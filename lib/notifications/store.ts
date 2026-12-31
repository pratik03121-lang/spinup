import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { hasClientDatabase, needsClientDatabase, notificationsStore as pgNotificationsStore } from "@/lib/client/postgres";
import { notificationDatabaseSchema, notificationSchema } from "./schema";
import type { NotificationDatabase } from "./schema";
import type { Notification, NotificationInput } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const FILE = path.join(DATA_DIR, "notifications.json");
const BACKUP_DIR = path.join(DATA_DIR, ".backups");
const MAX_NOTIFICATIONS = 2000;

let writeQueue: Promise<unknown> = Promise.resolve();
function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(work, work);
  writeQueue = run.then(() => undefined, () => undefined);
  return run;
}

function formatIssues(issues: { path: PropertyKey[]; message: string }[]) {
  return issues.map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`).join("\n");
}

async function readDatabase(): Promise<NotificationDatabase> {
  try {
    const raw = JSON.parse(await fs.readFile(FILE, "utf8"));
    const parsed = notificationDatabaseSchema.safeParse(raw);
    if (!parsed.success) throw new Error(`Invalid notifications database:\n${formatIssues(parsed.error.issues)}`);
    return parsed.data;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { updated_at: new Date().toISOString(), notifications: [] };
    throw error;
  }
}

async function writeDatabase(database: NotificationDatabase): Promise<void> {
  const parsed = notificationDatabaseSchema.safeParse({ ...database, updated_at: new Date().toISOString() });
  if (!parsed.success) throw new Error(`Refusing to save invalid notifications:\n${formatIssues(parsed.error.issues)}`);
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  try { await fs.copyFile(FILE, path.join(BACKUP_DIR, `notifications-${stamp}.json`)); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
  const temp = `${FILE}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temp, `${JSON.stringify(parsed.data, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
    await fs.rename(temp, FILE);
  } finally {
    await fs.rm(temp, { force: true });
  }
}

function normalize(input: NotificationInput): Notification {
  return notificationSchema.parse({
    ...input,
    id: input.id ?? `ntf_${randomUUID()}`,
    createdAt: input.createdAt ?? new Date().toISOString(),
    readAt: input.readAt ?? null,
  });
}

export async function createNotifications(inputs: NotificationInput[]): Promise<Notification[]> {
  if (!inputs.length) return [];
  if (needsClientDatabase) return [];
  if (hasClientDatabase) return pgNotificationsStore.createMany(inputs.map(normalize));
  return exclusive(async () => {
    const db = await readDatabase();
    const existingDedupe = new Set(db.notifications.map((n) => n.dedupeKey).filter(Boolean));
    const created: Notification[] = [];
    for (const input of inputs) {
      const next = normalize(input);
      if (next.dedupeKey && existingDedupe.has(next.dedupeKey)) continue;
      if (next.dedupeKey) existingDedupe.add(next.dedupeKey);
      created.push(next);
    }
    if (!created.length) return [];
    db.notifications = [...created.reverse(), ...db.notifications]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, MAX_NOTIFICATIONS);
    await writeDatabase(db);
    return created;
  });
}

export type NotificationQuery = {
  audienceType: Notification["audienceType"];
  audienceId?: string | null;
  siteIds?: string[];
  unreadOnly?: boolean;
  limit?: number;
};

function matchesAudience(notification: Notification, query: NotificationQuery): boolean {
  if (notification.audienceType !== query.audienceType) return false;
  if (query.audienceType === "admin") return notification.audienceId === null;
  if (notification.audienceId !== query.audienceId) return false;
  if (query.audienceType === "employee" && query.siteIds) {
    // Employees also receive notifications for assigned sites.
    return notification.audienceId === query.audienceId || Boolean(notification.siteId && query.siteIds.includes(notification.siteId) && notification.audienceId === null);
  }
  return true;
}

export async function listNotifications(query: NotificationQuery): Promise<Notification[]> {
  const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
  if (needsClientDatabase) return [];
  if (hasClientDatabase) return pgNotificationsStore.list(query);
  const db = await readDatabase();
  return db.notifications
    .filter((n) => matchesAudience(n, query))
    .filter((n) => (query.unreadOnly ? !n.readAt : true))
    .slice(0, limit);
}

export async function countUnreadNotifications(query: Omit<NotificationQuery, "limit" | "unreadOnly">): Promise<number> {
  if (needsClientDatabase) return 0;
  if (hasClientDatabase) return pgNotificationsStore.countUnread(query);
  const db = await readDatabase();
  return db.notifications.filter((n) => matchesAudience(n, query) && !n.readAt).length;
}

export async function markNotificationRead(query: Omit<NotificationQuery, "limit" | "unreadOnly"> & { id: string }): Promise<void> {
  if (needsClientDatabase) return;
  if (hasClientDatabase) return pgNotificationsStore.markRead(query);
  await exclusive(async () => {
    const db = await readDatabase();
    const now = new Date().toISOString();
    let changed = false;
    db.notifications = db.notifications.map((n) => {
      if (n.id !== query.id || !matchesAudience(n, query) || n.readAt) return n;
      changed = true;
      return { ...n, readAt: now };
    });
    if (changed) await writeDatabase(db);
  });
}

export async function markAllNotificationsRead(query: Omit<NotificationQuery, "limit" | "unreadOnly">): Promise<void> {
  if (needsClientDatabase) return;
  if (hasClientDatabase) return pgNotificationsStore.markAllRead(query);
  await exclusive(async () => {
    const db = await readDatabase();
    const now = new Date().toISOString();
    let changed = false;
    db.notifications = db.notifications.map((n) => {
      if (!matchesAudience(n, query) || n.readAt) return n;
      changed = true;
      return { ...n, readAt: now };
    });
    if (changed) await writeDatabase(db);
  });
}
