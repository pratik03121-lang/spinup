import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { hasClientDatabase, historyStore } from "@/lib/client/postgres";
import { siteSchema, themeSchema } from "@/lib/sites/schema";
import type { Site, Theme } from "@/lib/sites/types";

export type HistoryEntityType = "site" | "theme";
export type HistorySource = "manual" | "publish" | "pre-restore" | "import" | "restore";

export type VersionRecord = {
  id: string;
  entityType: HistoryEntityType;
  entityId: string;
  createdAt: string;
  actorType: "admin" | "employee" | "client" | "system";
  actorId: string;
  source: HistorySource;
  summary: string;
  hash: string;
  snapshot: Site | Theme;
};

const HISTORY_DIR = path.join(process.cwd(), "data", "history");
const MAX_VERSIONS = 100;

let queue: Promise<unknown> = Promise.resolve();
function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const run = queue.then(work, work);
  queue = run.then(() => undefined, () => undefined);
  return run;
}

function fileFor(entityType: HistoryEntityType, entityId: string): string {
  const safe = entityId.replace(/[^a-zA-Z0-9_-]/g, "_");
  return path.join(HISTORY_DIR, entityType, `${safe}.json`);
}

export function snapshotHash(snapshot: unknown): string {
  return createHash("sha256").update(JSON.stringify(snapshot)).digest("hex");
}

function hashIgnoringUpdatedAt(snapshot: Site | Theme): string {
  const clone = { ...(snapshot as Record<string, unknown>) };
  delete clone.updatedAt;
  return snapshotHash(clone);
}

async function readRecords(entityType: HistoryEntityType, entityId: string): Promise<VersionRecord[]> {
  if (hasClientDatabase) return historyStore.list(entityType, entityId, MAX_VERSIONS);
  try {
    const parsed = JSON.parse(await fs.readFile(fileFor(entityType, entityId), "utf8")) as VersionRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

/**
 * Append a version snapshot unless the entity is unchanged since the last
 * recorded version (updatedAt-only churn does not create noise versions).
 * Never throws into the caller path: history failures are logged.
 */
export async function appendVersion(
  entityType: HistoryEntityType,
  snapshot: Site | Theme,
  actor: { type: VersionRecord["actorType"]; id: string },
  source: HistorySource = "manual",
  summary?: string,
): Promise<VersionRecord | null> {
  try {
    const hash = hashIgnoringUpdatedAt(snapshot);
    return await exclusive(async () => {
      const existing = await readRecords(entityType, snapshot.id);
      if (existing[0]?.hash === hash) return null;
      const name = entityType === "site" ? (snapshot as Site).business?.name : (snapshot as Theme).name;
      const record: VersionRecord = {
        id: randomUUID(),
        entityType,
        entityId: snapshot.id,
        createdAt: new Date().toISOString(),
        actorType: actor.type,
        actorId: actor.id,
        source,
        summary: summary || `${entityType === "site" ? "Site" : "Theme"} saved${name ? `: ${name}` : ""}`,
        hash,
        snapshot: structuredClone(snapshot),
      };
      const next = [record, ...existing].slice(0, MAX_VERSIONS);
      if (hasClientDatabase) {
        await historyStore.append(record, next.map((r) => r.id));
      } else {
        const file = fileFor(entityType, snapshot.id);
        await fs.mkdir(path.dirname(file), { recursive: true });
        const temp = `${file}.${randomUUID()}.tmp`;
        try {
          await fs.writeFile(temp, JSON.stringify(next), { mode: 0o600 });
          await fs.rename(temp, file);
        } finally { await fs.rm(temp, { force: true }); }
      }
      return record;
    });
  } catch (error) {
    console.error("version history append failed", { entityType, entityId: snapshot.id });
    return null;
  }
}

export async function listVersions(entityType: HistoryEntityType, entityId: string): Promise<VersionRecord[]> {
  return readRecords(entityType, entityId);
}

export async function getVersion(entityType: HistoryEntityType, entityId: string, versionId: string): Promise<VersionRecord | null> {
  const records = await readRecords(entityType, entityId);
  return records.find((r) => r.id === versionId) ?? null;
}

/** Validate a stored snapshot against the *current* schema before any restore. */
export function parseSnapshot(entityType: HistoryEntityType, snapshot: unknown): { ok: true; data: Site | Theme } | { ok: false; error: string } {
  const result = entityType === "site" ? siteSchema.safeParse(snapshot) : themeSchema.safeParse(snapshot);
  if (!result.success) {
    return { ok: false, error: result.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ") };
  }
  return { ok: true, data: result.data as Site | Theme };
}

/** Human-readable field-level diff between the current entity and a snapshot. */
export function diffSnapshot(entityType: HistoryEntityType, current: Site | Theme, snapshot: Site | Theme): string[] {
  const lines: string[] = [];
  if (entityType === "site") {
    const a = current as Site, b = snapshot as Site;
    if (a.status !== b.status) lines.push(`Status: ${a.status} → ${b.status}`);
    if (a.slug !== b.slug) lines.push(`Slug: ${a.slug} → ${b.slug}`);
    if (a.themeId !== b.themeId) lines.push("Theme changed");
    if (a.plan !== b.plan) lines.push(`Plan: ${a.plan ?? "custom"} → ${b.plan ?? "custom"}`);
    if ((a.technology ?? "nextjs") !== (b.technology ?? "nextjs")) lines.push(`Technology: ${a.technology ?? "nextjs"} → ${b.technology ?? "nextjs"}`);
    if (a.business.name !== b.business.name) lines.push(`Business name: ${a.business.name} → ${b.business.name}`);
    if (a.business.contact.email !== b.business.contact.email) lines.push("Contact email changed");
    if (a.business.contact.phoneDisplay !== b.business.contact.phoneDisplay) lines.push("Contact phone changed");
    if (a.business.address.city !== b.business.address.city || a.business.address.street !== b.business.address.street) lines.push("Address changed");
    if (a.seo.title !== b.seo.title) lines.push("SEO title changed");
    if (a.seo.description !== b.seo.description) lines.push("SEO description changed");
    const currentSlugs = a.pages.map((p) => p.slug), snapSlugs = b.pages.map((p) => p.slug);
    const added = snapSlugs.filter((s) => !currentSlugs.includes(s));
    const removed = currentSlugs.filter((s) => !snapSlugs.includes(s));
    if (added.length) lines.push(`Pages added: ${added.join(", ")}`);
    if (removed.length) lines.push(`Pages removed: ${removed.join(", ")}`);
    if (!added.length && !removed.length && a.pages.length !== b.pages.length) lines.push(`Page count: ${a.pages.length} → ${b.pages.length}`);
    const sectionCount = (s: Site) => s.pages.reduce((n, p) => n + p.sections.length, 0);
    if (sectionCount(a) !== sectionCount(b)) lines.push(`Section count: ${sectionCount(a)} → ${sectionCount(b)}`);
  } else {
    const a = current as Theme, b = snapshot as Theme;
    if (a.name !== b.name) lines.push(`Name: ${a.name} → ${b.name}`);
    if ((a.tier ?? "1.0") !== (b.tier ?? "1.0")) lines.push(`Tier: ${a.tier ?? "1.0"} → ${b.tier ?? "1.0"}`);
    if ((a.technology ?? "nextjs") !== (b.technology ?? "nextjs")) lines.push(`Technology: ${a.technology ?? "nextjs"} → ${b.technology ?? "nextjs"}`);
    const keys = new Set([...Object.keys(a.tokens ?? {}), ...Object.keys(b.tokens ?? {})]);
    const changed = [...keys].filter((k) => JSON.stringify((a.tokens as Record<string, unknown>)[k]) !== JSON.stringify((b.tokens as Record<string, unknown>)[k]));
    if (changed.length) lines.push(`Design tokens changed: ${changed.join(", ")}`);
  }
  return lines.length ? lines : ["No field differences detected (formatting/metadata only)"];
}
