import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { hasClientDatabase } from "@/lib/client/postgres";
import { analyticsConnectionSchema, analyticsSnapshotSchema, oauthTokenSchema, type AnalyticsConnection, type AnalyticsSnapshotDaily, type OAuthTokenRecord } from "./schema";

const DIR = path.join(process.cwd(), "data");
const CONN = path.join(DIR, "analytics-connections.json");
const TOK = path.join(DIR, "oauth-tokens.json");
const SNAP = path.join(DIR, "analytics-snapshots.json");

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try { return JSON.parse(await fs.readFile(file, "utf8")) as T; } catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return fallback; throw e; }
}
async function writeJson(file: string, data: unknown) {
  await fs.mkdir(DIR, { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmp, file);
}

export async function getAnalyticsConnection(siteId: string): Promise<AnalyticsConnection | null> {
  if (hasClientDatabase) { const { analyticsPgStore } = await import("@/lib/client/postgres"); return (analyticsPgStore as any).getConnection(siteId); }
  const all = await readJson<unknown[]>(CONN, []);
  const row = all.find((r: any) => r?.siteId === siteId);
  return row ? analyticsConnectionSchema.parse(row) : null;
}

export async function saveAnalyticsConnection(input: AnalyticsConnection): Promise<AnalyticsConnection> {
  const value = analyticsConnectionSchema.parse(input);
  if (hasClientDatabase) { const { analyticsPgStore } = await import("@/lib/client/postgres"); return (analyticsPgStore as any).saveConnection(value); }
  const all = await readJson<any[]>(CONN, []);
  const idx = all.findIndex((r) => r?.siteId === value.siteId);
  if (idx >= 0) all[idx] = value; else all.push(value);
  await writeJson(CONN, all);
  return value;
}

export async function getOAuthToken(siteId: string, provider: "google"): Promise<OAuthTokenRecord | null> {
  if (hasClientDatabase) { const { analyticsPgStore } = await import("@/lib/client/postgres"); return (analyticsPgStore as any).getToken(siteId, provider); }
  const all = await readJson<any[]>(TOK, []);
  const row = all.find((r) => r?.siteId === siteId && r?.provider === provider);
  return row ? oauthTokenSchema.parse(row) : null;
}

export async function saveOAuthToken(input: OAuthTokenRecord): Promise<OAuthTokenRecord> {
  const value = oauthTokenSchema.parse(input);
  if (hasClientDatabase) { const { analyticsPgStore } = await import("@/lib/client/postgres"); return (analyticsPgStore as any).saveToken(value); }
  const all = await readJson<any[]>(TOK, []);
  const idx = all.findIndex((r) => r?.siteId === value.siteId && r?.provider === value.provider);
  if (idx >= 0) all[idx] = value; else all.push(value);
  await writeJson(TOK, all);
  return value;
}

export async function deleteOAuthToken(siteId: string, provider: "google"): Promise<void> {
  if (hasClientDatabase) { const { analyticsPgStore } = await import("@/lib/client/postgres"); return (analyticsPgStore as any).deleteToken(siteId, provider); }
  const all = await readJson<any[]>(TOK, []);
  await writeJson(TOK, all.filter((r) => !(r?.siteId === siteId && r?.provider === provider)));
}

export async function listAnalyticsConnections(): Promise<AnalyticsConnection[]> {
  if (hasClientDatabase) { const { analyticsPgStore } = await import("@/lib/client/postgres"); return (analyticsPgStore as any).listConnections(); }
  const all = await readJson<any[]>(CONN, []);
  return all.map((r) => analyticsConnectionSchema.parse(r));
}

export async function listAnalyticsSnapshots(siteId: string, days = 90): Promise<AnalyticsSnapshotDaily[]> {
  if (hasClientDatabase) { const { analyticsPgStore } = await import("@/lib/client/postgres"); return (analyticsPgStore as any).listSnapshots(siteId, days); }
  const all = await readJson<any[]>(SNAP, []);
  const cutoff = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  return all.filter((r) => r?.siteId === siteId && r?.date >= cutoff).map((r) => analyticsSnapshotSchema.parse(r)).sort((a,b)=>a.date.localeCompare(b.date));
}

export async function upsertAnalyticsSnapshots(items: AnalyticsSnapshotDaily[]): Promise<void> {
  const parsed = items.map((i) => analyticsSnapshotSchema.parse(i));
  if (!parsed.length) return;
  if (hasClientDatabase) { const { analyticsPgStore } = await import("@/lib/client/postgres"); return (analyticsPgStore as any).upsertSnapshots(parsed); }
  const all = await readJson<any[]>(SNAP, []);
  for (const item of parsed) {
    const idx = all.findIndex((r) => r?.siteId === item.siteId && r?.date === item.date && r?.source === item.source);
    if (idx >= 0) all[idx] = item; else all.push(item);
  }
  await writeJson(SNAP, all);
}
