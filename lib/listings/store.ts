import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { hasClientDatabase } from "@/lib/client/postgres";
import { listingConnectionSchema, listingFieldStateSchema, listingSyncRunSchema, type ListingConnection, type ListingFieldState, type ListingSyncRun } from "./schema";

const DIR = path.join(process.cwd(), "data");
const CONN = path.join(DIR, "listing-connections.json");
const STATE = path.join(DIR, "listing-field-states.json");
const RUNS = path.join(DIR, "listing-sync-runs.json");
async function readJson<T>(file: string, fallback: T): Promise<T> { try { return JSON.parse(await fs.readFile(file, "utf8")) as T; } catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return fallback; throw e; } }
async function writeJson(file: string, data: unknown) { await fs.mkdir(DIR, { recursive: true }); const tmp = `${file}.${process.pid}.${Date.now()}.tmp`; await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8"); await fs.rename(tmp, file); }

export async function getListingConnection(siteId: string): Promise<ListingConnection | null> {
  if (hasClientDatabase) { const { listingsPgStore } = await import("@/lib/client/postgres"); return (listingsPgStore as any).getConnection(siteId); }
  const all = await readJson<any[]>(CONN, []); const row = all.find((r) => r?.siteId === siteId); return row ? listingConnectionSchema.parse(row) : null;
}
export async function saveListingConnection(value: ListingConnection): Promise<ListingConnection> {
  const parsed = listingConnectionSchema.parse(value);
  if (hasClientDatabase) { const { listingsPgStore } = await import("@/lib/client/postgres"); return (listingsPgStore as any).saveConnection(parsed); }
  const all = await readJson<any[]>(CONN, []); const idx = all.findIndex((r) => r?.siteId === parsed.siteId); if (idx >= 0) all[idx] = parsed; else all.push(parsed); await writeJson(CONN, all); return parsed;
}
export async function listListingFieldStates(siteId: string): Promise<ListingFieldState[]> {
  if (hasClientDatabase) { const { listingsPgStore } = await import("@/lib/client/postgres"); return (listingsPgStore as any).listFieldStates(siteId); }
  const all = await readJson<any[]>(STATE, []); return all.filter((r) => r?.siteId === siteId).map((r) => listingFieldStateSchema.parse(r));
}
export async function saveListingFieldStates(siteId: string, states: ListingFieldState[]) {
  const parsed = states.map((s) => listingFieldStateSchema.parse(s));
  if (hasClientDatabase) { const { listingsPgStore } = await import("@/lib/client/postgres"); return (listingsPgStore as any).saveFieldStates(siteId, parsed); }
  const all = await readJson<any[]>(STATE, []); const rest = all.filter((r) => r?.siteId !== siteId); await writeJson(STATE, [...rest, ...parsed]);
}
export async function addListingSyncRun(run: ListingSyncRun) {
  const parsed = listingSyncRunSchema.parse(run);
  if (hasClientDatabase) { const { listingsPgStore } = await import("@/lib/client/postgres"); return (listingsPgStore as any).addRun(parsed); }
  const all = await readJson<any[]>(RUNS, []); all.unshift(parsed); await writeJson(RUNS, all.slice(0, 500));
}
export async function listListingSyncRuns(siteId: string): Promise<ListingSyncRun[]> {
  if (hasClientDatabase) { const { listingsPgStore } = await import("@/lib/client/postgres"); return (listingsPgStore as any).listRuns(siteId); }
  const all = await readJson<any[]>(RUNS, []); return all.filter((r) => r?.siteId === siteId).map((r) => listingSyncRunSchema.parse(r)).slice(0, 50);
}
