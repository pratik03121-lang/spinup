import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { hasClientDatabase, seoHistoryStore } from "@/lib/client/postgres";
import { buildSeoReport } from "@/lib/sites/seo-report";
import type { Site, ThemeTokens } from "@/lib/sites/types";

/**
 * Persisted SEO health snapshots. Derived only from the stored site record
 * (on-site checks) — never invented rankings, traffic or backlink metrics.
 */
export type SeoSnapshot = {
  id: string;
  siteId: string;
  createdAt: string;
  source: "manual" | "cron" | "publish";
  score: number;
  grade: string;
  onPageScore: number;
  counts: { high: number; medium: number; low: number };
  pageScores: { pageId: string; title: string; slug: string; score: number }[];
  issuesHash: string;
};

const HISTORY_DIR = path.join(process.cwd(), "data", "seo-history");
const MAX_SNAPSHOTS = 200;

function fileFor(siteId: string): string {
  return path.join(HISTORY_DIR, `${siteId.replace(/[^a-zA-Z0-9_-]/g, "_")}.json`);
}

export function issuesHash(findings: { title: string }[]): string {
  return createHash("sha256").update(findings.map((f) => f.title).sort().join("\n")).digest("hex").slice(0, 16);
}

export async function generateSeoSnapshot(site: Site, tokens: ThemeTokens, source: SeoSnapshot["source"] = "manual"): Promise<SeoSnapshot> {
  const report = buildSeoReport(site, tokens);
  const snapshot: SeoSnapshot = {
    id: randomUUID(),
    siteId: site.id,
    createdAt: new Date().toISOString(),
    source,
    score: report.score,
    grade: report.grade,
    onPageScore: report.onPageScore,
    counts: report.counts,
    pageScores: report.pages.map((p) => ({ pageId: p.id, title: p.title, slug: p.slug, score: p.score })),
    issuesHash: issuesHash(report.findings),
  };
  await saveSnapshot(snapshot);
  return snapshot;
}

export async function saveSnapshot(snapshot: SeoSnapshot): Promise<void> {
  if (hasClientDatabase) {
    await seoHistoryStore.append(snapshot);
    return;
  }
  const file = fileFor(snapshot.siteId);
  await fs.mkdir(path.dirname(file), { recursive: true });
  let existing: SeoSnapshot[] = [];
  try { existing = JSON.parse(await fs.readFile(file, "utf8")) as SeoSnapshot[]; } catch { existing = []; }
  const next = [snapshot, ...(Array.isArray(existing) ? existing : [])].slice(0, MAX_SNAPSHOTS);
  const temp = `${file}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temp, JSON.stringify(next), { mode: 0o600 });
    await fs.rename(temp, file);
  } finally { await fs.rm(temp, { force: true }); }
}

export async function listSeoSnapshots(siteId: string, limit = 50): Promise<SeoSnapshot[]> {
  if (hasClientDatabase) return seoHistoryStore.list(siteId, limit);
  try {
    const parsed = JSON.parse(await fs.readFile(fileFor(siteId), "utf8")) as SeoSnapshot[];
    return (Array.isArray(parsed) ? parsed : []).slice(0, limit);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

export async function latestSeoSnapshot(siteId: string): Promise<SeoSnapshot | null> {
  const [latest] = await listSeoSnapshots(siteId, 1);
  return latest ?? null;
}
