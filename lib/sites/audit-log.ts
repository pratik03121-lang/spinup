import "server-only";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { auditStore, hasClientDatabase } from "@/lib/client/postgres";

export type AuditActorType = "admin" | "employee" | "client" | "system";

export type AuditEntry = {
  id: string;
  at: string;
  actorType: AuditActorType;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
};

const AUDIT_FILE = path.join(process.cwd(), "data", "audit.jsonl");
const MAX_SUMMARY_LENGTH = 300;

function sanitizeSummary(summary: string): string {
  return summary.replace(/\s+/g, " ").trim().slice(0, MAX_SUMMARY_LENGTH);
}

/**
 * Append an immutable audit row. Never throws: auditing must not break the
 * business action that triggered it. Summaries must not contain secrets,
 * passwords, tokens, or lead message contents.
 */
export async function recordAudit(input: Omit<AuditEntry, "id" | "at">): Promise<void> {
  const entry: AuditEntry = {
    ...input,
    id: randomUUID(),
    at: new Date().toISOString(),
    summary: sanitizeSummary(input.summary),
  };
  try {
    if (hasClientDatabase) {
      await auditStore.append(entry);
      return;
    }
    await fs.mkdir(path.dirname(AUDIT_FILE), { recursive: true });
    await fs.appendFile(AUDIT_FILE, `${JSON.stringify(entry)}\n`, { encoding: "utf8", mode: 0o600 });
  } catch {
    console.error("audit record failed", { action: entry.action, entityType: entry.entityType, entityId: entry.entityId });
  }
}

export async function listAudit(filter: { entityType?: string; entityId?: string; q?: string; limit?: number } = {}): Promise<AuditEntry[]> {
  const limit = Math.min(Math.max(filter.limit ?? 200, 1), 1000);
  let entries: AuditEntry[];
  if (hasClientDatabase) {
    entries = await auditStore.list(limit);
  } else {
    try {
      const text = await fs.readFile(AUDIT_FILE, "utf8");
      entries = text.split("\n").filter(Boolean).map((line) => {
        try { return JSON.parse(line) as AuditEntry; } catch { return null; }
      }).filter((e): e is AuditEntry => e !== null).reverse();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
  }
  const q = filter.q?.trim().toLowerCase();
  return entries.filter((entry) =>
    (!filter.entityType || entry.entityType === filter.entityType) &&
    (!filter.entityId || entry.entityId === filter.entityId) &&
    (!q || [entry.action, entry.entityType, entry.entityId, entry.summary, entry.actorId].some((v) => v.toLowerCase().includes(q)))
  ).slice(0, limit);
}
