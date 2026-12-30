import "server-only";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { hasClientDatabase } from "@/lib/client/postgres";

export type IntegrationRun = {
  id: string;
  at: string;
  provider: string;
  siteId?: string;
  action: string;
  status: "ok" | "error" | "skipped";
  durationMs: number;
  error?: string;
  meta?: Record<string, unknown>;
};

const FILE = path.join(process.cwd(), "data", "integration-runs.jsonl");
const MAX = 2000;

function sanitizeMeta(meta?: Record<string, unknown>) {
  if (!meta) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    const key = k.toLowerCase();
    if (["token", "authorization", "secret", "password", "refresh", "access", "email", "phone", "message"].some((s) => key.includes(s))) continue;
    out[k] = typeof v === "string" ? v.slice(0, 500) : v;
  }
  return out;
}

export async function recordIntegrationRun(input: Omit<IntegrationRun, "id" | "at">): Promise<void> {
  const entry: IntegrationRun = { ...input, id: randomUUID(), at: new Date().toISOString(), error: input.error?.slice(0, 500), meta: sanitizeMeta(input.meta) };
  try {
    if (hasClientDatabase) {
      const { integrationRunsStore } = await import("@/lib/client/postgres");
      const store = (integrationRunsStore as undefined | { append?: (e: IntegrationRun) => Promise<void> });
      if (store?.append) { await store.append(entry); return; }
    }
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.appendFile(FILE, JSON.stringify(entry) + "\n", { encoding: "utf8", mode: 0o600 });
  } catch {
    console.error("integration run record failed", { provider: entry.provider, action: entry.action, status: entry.status });
  }
}

export async function listIntegrationRuns(limit = 200): Promise<IntegrationRun[]> {
  try {
    if (hasClientDatabase) {
      const { integrationRunsStore } = await import("@/lib/client/postgres");
      const store = (integrationRunsStore as undefined | { list?: (n: number) => Promise<IntegrationRun[]> });
      if (store?.list) return await store.list(limit);
    }
    const text = await fs.readFile(FILE, "utf8");
    return text.split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l) as IntegrationRun; } catch { return null; } })
      .filter((v): v is IntegrationRun => Boolean(v)).reverse().slice(0, limit);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    return [];
  }
}

export async function runIntegration<T>(input: Omit<IntegrationRun, "id" | "at" | "durationMs" | "status" | "error">, fn: () => Promise<T>): Promise<T> {
  const start = Date.now();
  try {
    const result = await fn();
    await recordIntegrationRun({ ...input, status: "ok", durationMs: Date.now() - start });
    return result;
  } catch (error) {
    await recordIntegrationRun({ ...input, status: "error", durationMs: Date.now() - start, error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}
