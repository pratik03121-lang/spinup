import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { hasClientDatabase } from "@/lib/client/postgres";
import { reviewRequestSchema, reviewRecordSchema, type ReviewRequest, type ReviewRecord } from "./schema";

const DIR = path.join(process.cwd(), "data");
const REQ = path.join(DIR, "review-requests.json");
const REC = path.join(DIR, "review-records.json");
async function readJson<T>(file: string, fallback: T): Promise<T> { try { return JSON.parse(await fs.readFile(file, "utf8")) as T; } catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return fallback; throw e; } }
async function writeJson(file: string, data: unknown) { await fs.mkdir(DIR, { recursive: true }); const tmp = `${file}.${process.pid}.${Date.now()}.tmp`; await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8"); await fs.rename(tmp, file); }

export async function listReviewRequests(siteId: string): Promise<ReviewRequest[]> {
  if (hasClientDatabase) { const { reviewsPgStore } = await import("@/lib/client/postgres"); return (reviewsPgStore as any).listRequests(siteId); }
  const all = await readJson<any[]>(REQ, []); return all.filter((r)=>r?.siteId===siteId).map((r)=>reviewRequestSchema.parse(r)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}
export async function saveReviewRequest(value: ReviewRequest) {
  const parsed = reviewRequestSchema.parse(value);
  if (hasClientDatabase) { const { reviewsPgStore } = await import("@/lib/client/postgres"); return (reviewsPgStore as any).saveRequest(parsed); }
  const all = await readJson<any[]>(REQ, []); all.unshift(parsed); await writeJson(REQ, all.slice(0, 2000)); return parsed;
}
export async function getReviewRequestByTokenHash(tokenHash: string): Promise<ReviewRequest | null> {
  if (hasClientDatabase) { const { reviewsPgStore } = await import("@/lib/client/postgres"); return (reviewsPgStore as any).getRequestByTokenHash(tokenHash); }
  const all = await readJson<any[]>(REQ, []); const row = all.find((r)=>r?.tokenHash===tokenHash); return row ? reviewRequestSchema.parse(row) : null;
}
export async function markReviewRequestOpened(tokenHash: string) {
  if (hasClientDatabase) { const { reviewsPgStore } = await import("@/lib/client/postgres"); return (reviewsPgStore as any).markOpened(tokenHash); }
  const all = await readJson<any[]>(REQ, []); const idx = all.findIndex((r)=>r?.tokenHash===tokenHash); if (idx<0) return; if (!all[idx].openedAt) { all[idx].openedAt = new Date().toISOString(); all[idx].status = "opened"; await writeJson(REQ, all); }
}
export async function listReviewRecords(siteId: string): Promise<ReviewRecord[]> {
  if (hasClientDatabase) { const { reviewsPgStore } = await import("@/lib/client/postgres"); return (reviewsPgStore as any).listRecords(siteId); }
  const all = await readJson<any[]>(REC, []); return all.filter((r)=>r?.siteId===siteId).map((r)=>reviewRecordSchema.parse(r)).sort((a,b)=>(b.publishedAt||b.fetchedAt).localeCompare(a.publishedAt||a.fetchedAt));
}
export async function saveReviewRecord(value: ReviewRecord) {
  const parsed = reviewRecordSchema.parse(value);
  if (hasClientDatabase) { const { reviewsPgStore } = await import("@/lib/client/postgres"); return (reviewsPgStore as any).saveRecord(parsed); }
  const all = await readJson<any[]>(REC, []);
  const idx = all.findIndex((r)=>r?.id===parsed.id || (parsed.externalId && r?.siteId===parsed.siteId && r?.source===parsed.source && r?.externalId===parsed.externalId));
  if (idx>=0) all[idx] = { ...all[idx], ...parsed }; else all.unshift(parsed);
  await writeJson(REC, all.slice(0, 5000));
  return parsed;
}
