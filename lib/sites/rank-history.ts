import "server-only";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { hasClientDatabase, needsClientDatabase, rankStore } from "@/lib/client/postgres";
import { gscConfigured, querySearchAnalytics, type GscRow } from "@/lib/rank/gsc";
import type { Site } from "@/lib/sites/types";

/**
 * Keyword rank tracking backed by the free Google Search Console API.
 * Storage mirrors the inbox pattern: one record per site (JSON file locally,
 * single jsonb row in Postgres) holding tracked keywords + daily snapshots.
 */
export type RankKeyword = {
  id: string;
  keyword: string;
  pageUrl?: string;
  source: "manual" | "gsc";
  createdAt: string;
};

export type RankSnapshot = {
  keywordId: string | null;
  query: string;
  page: string;
  date: string; // YYYY-MM-DD (Search Console data date)
  position: number; // average position that day, 1dp
  clicks: number;
  impressions: number;
};

export type RankData = { keywords: RankKeyword[]; snapshots: RankSnapshot[] };

const EMPTY: RankData = { keywords: [], snapshots: [] };
const MAX_KEYWORDS = 500;
const MAX_SNAPSHOTS = 10000;

function fileFor(siteId: string): string {
  return path.join(process.cwd(), "data", "rank", `${siteId.replace(/[^a-zA-Z0-9_-]/g, "_")}.json`);
}

let queue: Promise<unknown> = Promise.resolve();
function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const run = queue.then(work, work);
  queue = run.then(() => undefined, () => undefined);
  return run;
}

export async function readRankData(siteId: string): Promise<RankData> {
  if (needsClientDatabase) return structuredClone(EMPTY);
  if (hasClientDatabase) return rankStore.read(siteId);
  try {
    const parsed = JSON.parse(await fs.readFile(fileFor(siteId), "utf8")) as RankData;
    return { keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [], snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [] };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return structuredClone(EMPTY);
    throw error;
  }
}

export async function writeRankData(siteId: string, data: RankData): Promise<void> {
  const next: RankData = {
    keywords: data.keywords.slice(0, MAX_KEYWORDS),
    snapshots: [...data.snapshots].sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_SNAPSHOTS),
  };
  if (hasClientDatabase) { await rankStore.write(siteId, next); return; }
  const file = fileFor(siteId);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temp, JSON.stringify(next), { mode: 0o600 });
    await fs.rename(temp, file);
  } finally { await fs.rm(temp, { force: true }); }
}

export async function updateRankData(siteId: string, mutate: (data: RankData) => RankData): Promise<RankData> {
  return exclusive(async () => {
    const next = mutate(await readRankData(siteId));
    await writeRankData(siteId, next);
    return next;
  });
}

export function deriveGscProperty(site: Pick<Site, "domains" | "gscProperty">): string | null {
  if (site.gscProperty?.trim()) return site.gscProperty.trim();
  const domain = site.domains[0]?.replace(/^www\./i, "").toLowerCase();
  return domain ? `sc-domain:${domain}` : null;
}

/** Pure aggregation: GSC rows -> dated snapshots matched to tracked keywords. */
export function rowsToSnapshots(rows: GscRow[], keywords: RankKeyword[]): RankSnapshot[] {
  return rows.map((row) => {
    const [query = "", page = "", date = ""] = row.keys;
    const match = keywords.find((k) =>
      k.keyword.trim().toLowerCase() === query.trim().toLowerCase() && (!k.pageUrl || k.pageUrl === page));
    return {
      keywordId: match?.id ?? null,
      query, page, date,
      position: Math.round(row.position * 10) / 10,
      clicks: Math.round(row.clicks),
      impressions: Math.round(row.impressions),
    };
  }).filter((s) => s.date && s.query);
}

/** Pure: top queries by impressions (for auto-discovery of tracked keywords). */
export function topQueries(rows: GscRow[], limit = 100): { query: string; page: string; impressions: number }[] {
  const byQuery = new Map<string, { page: string; impressions: number; bestPageImpressions: number }>();
  for (const row of rows) {
    const [query = "", page = ""] = row.keys;
    if (!query) continue;
    const current = byQuery.get(query);
    if (!current) {
      byQuery.set(query, { page, impressions: row.impressions, bestPageImpressions: row.impressions });
      continue;
    }
    current.impressions += row.impressions;
    if (row.impressions > current.bestPageImpressions) {
      current.bestPageImpressions = row.impressions;
      current.page = page;
    }
  }
  return [...byQuery.entries()]
    .map(([query, v]) => ({ query, page: v.page, impressions: v.impressions }))
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, limit);
}

export type SyncResult = { ok: boolean; property?: string; rows?: number; error?: string };

/**
 * Sync one site from Search Console. Window ends 2 days ago (Google lag).
 * Refreshes the last 16 days and replaces rows for those dates (idempotent).
 */
export async function syncSiteRankings(site: Site): Promise<SyncResult> {
  if (!gscConfigured()) return { ok: false, error: "Google service account is not configured on the server (see docs/RANK-TRACKING.md)." };
  const property = deriveGscProperty(site);
  if (!property) return { ok: false, error: "No Search Console property. Map a domain or set the property in the Rankings panel." };
  const end = new Date(Date.now() - 2 * 86400000);
  const start = new Date(end.getTime() - 15 * 86400000);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  let rows: GscRow[];
  try {
    rows = await querySearchAnalytics(property, fmt(start), fmt(end));
  } catch (error) {
    return { ok: false, property, error: error instanceof Error ? error.message : "Search Console query failed." };
  }
  await updateRankData(site.id, (data) => {
    // Auto-discover top queries as tracked keywords.
    const keywords = [...data.keywords];
    const now = new Date().toISOString();
    for (const top of topQueries(rows)) {
      const exists = keywords.some((k) => k.keyword.trim().toLowerCase() === top.query.trim().toLowerCase());
      if (!exists && keywords.length < MAX_KEYWORDS) {
        keywords.push({ id: randomUUID(), keyword: top.query, pageUrl: top.page || undefined, source: "gsc", createdAt: now });
      }
    }
    const fresh = rowsToSnapshots(rows, keywords);
    const freshKeys = new Set(fresh.map((s) => `${s.date}|${s.query}|${s.page}`));
    const kept = data.snapshots.filter((s) => !freshKeys.has(`${s.date}|${s.query}|${s.page}`));
    return { keywords, snapshots: [...fresh, ...kept] };
  });
  return { ok: true, property, rows: rows.length };
}
