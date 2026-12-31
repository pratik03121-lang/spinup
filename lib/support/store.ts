import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { hasClientDatabase, needsClientDatabase, supportStore as pgSupportStore } from "@/lib/client/postgres";
import { supportDatabaseSchema, supportTicketSchema } from "./schema";
import type { SupportDatabase } from "./schema";
import type { SupportMessage, SupportTicket } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const SUPPORT_FILE = path.join(DATA_DIR, "support.json");
const BACKUP_DIR = path.join(DATA_DIR, ".backups");

let writeQueue: Promise<unknown> = Promise.resolve();

function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(work, work);
  writeQueue = run.then(() => undefined, () => undefined);
  return run;
}

function formatIssues(issues: { path: PropertyKey[]; message: string }[]) {
  return issues.map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`).join("\n");
}

async function readDatabase(): Promise<SupportDatabase> {
  try {
    const raw = JSON.parse(await fs.readFile(SUPPORT_FILE, "utf8"));
    const parsed = supportDatabaseSchema.safeParse(raw);
    if (!parsed.success) throw new Error(`Invalid support database:\n${formatIssues(parsed.error.issues)}`);
    return parsed.data;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { updated_at: new Date().toISOString(), tickets: [] };
    }
    throw error;
  }
}

async function backupExistingDatabase(): Promise<void> {
  await fs.mkdir(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  try {
    await fs.copyFile(SUPPORT_FILE, path.join(BACKUP_DIR, `support-${stamp}.json`));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

async function writeDatabase(database: SupportDatabase): Promise<void> {
  const parsed = supportDatabaseSchema.safeParse({ ...database, updated_at: new Date().toISOString() });
  if (!parsed.success) throw new Error(`Refusing to save invalid support data:\n${formatIssues(parsed.error.issues)}`);
  await fs.mkdir(DATA_DIR, { recursive: true });
  await backupExistingDatabase();
  const temporary = `${SUPPORT_FILE}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporary, `${JSON.stringify(parsed.data, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
    await fs.rename(temporary, SUPPORT_FILE);
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

export async function listSupportTickets(): Promise<SupportTicket[]> {
  if (needsClientDatabase) return [];
  if (hasClientDatabase) return pgSupportStore.list();
  return (await readDatabase()).tickets.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getSupportTicket(id: string): Promise<SupportTicket | undefined> {
  if (hasClientDatabase) return pgSupportStore.get(id);
  return (await listSupportTickets()).find((ticket) => ticket.id === id);
}

export async function listSupportTicketsForSite(siteId: string): Promise<SupportTicket[]> {
  return (await listSupportTickets()).filter((ticket) => ticket.siteId === siteId);
}

export async function listSupportTicketsForClient(clientAccountId: string): Promise<SupportTicket[]> {
  return (await listSupportTickets()).filter((ticket) => ticket.clientAccountId === clientAccountId);
}

export async function listSupportTicketsForEmployee(employeeId: string, siteIds: string[]): Promise<SupportTicket[]> {
  const allowed = new Set(siteIds);
  return (await listSupportTickets()).filter((ticket) => allowed.has(ticket.siteId) || ticket.assignedToEmployeeId === employeeId);
}

export async function createSupportTicket(ticket: SupportTicket): Promise<SupportTicket> {
  if (hasClientDatabase || needsClientDatabase) return pgSupportStore.create(ticket);
  return exclusive(async () => {
    const parsed = supportTicketSchema.safeParse(ticket);
    if (!parsed.success) throw new Error(`Invalid support ticket:\n${formatIssues(parsed.error.issues)}`);
    const db = await readDatabase();
    if (db.tickets.some((entry) => entry.id === parsed.data.id)) throw new Error("A support ticket with this ID already exists.");
    db.tickets.push(parsed.data);
    await writeDatabase(db);
    return parsed.data;
  });
}

export async function updateSupportTicket(
  id: string,
  mutate: (ticket: SupportTicket) => SupportTicket,
): Promise<SupportTicket> {
  if (hasClientDatabase || needsClientDatabase) return pgSupportStore.update(id, mutate);
  return exclusive(async () => {
    const db = await readDatabase();
    const index = db.tickets.findIndex((ticket) => ticket.id === id);
    if (index === -1) throw new Error("Support ticket not found.");
    const next = supportTicketSchema.safeParse({ ...mutate(structuredClone(db.tickets[index])), updatedAt: new Date().toISOString() });
    if (!next.success) throw new Error(`Invalid support ticket:\n${formatIssues(next.error.issues)}`);
    db.tickets[index] = next.data;
    await writeDatabase(db);
    return next.data;
  });
}

export async function appendSupportMessage(
  id: string,
  message: SupportMessage,
  mutateTicket?: (ticket: SupportTicket) => SupportTicket,
): Promise<SupportTicket> {
  return updateSupportTicket(id, (ticket) => {
    const base = mutateTicket ? mutateTicket(ticket) : ticket;
    return {
      ...base,
      messages: [...base.messages, message],
      lastReplyAt: message.createdAt,
      updatedAt: message.createdAt,
    };
  });
}
