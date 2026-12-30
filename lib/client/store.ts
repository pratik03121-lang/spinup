import "server-only";
import { accounts, hasClientDatabase, needsClientDatabase } from "./postgres";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { clientAccountsDatabaseSchema, clientAccountSchema } from "./schema";
import type { ClientAccount, ClientAccountsDatabase } from "./types";
import { siteTechnology } from "@/lib/sites/plans";

const DATA_DIR = path.join(process.cwd(), "data");
const CLIENTS_FILE = path.join(DATA_DIR, "clients.json");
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

async function readDatabase(): Promise<ClientAccountsDatabase> {
  let raw: unknown;
  try {
    raw = JSON.parse(await fs.readFile(CLIENTS_FILE, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { updated_at: new Date().toISOString(), clients: [] };
    }
    throw error;
  }
  const parsed = clientAccountsDatabaseSchema.safeParse(raw);
  if (!parsed.success) throw new Error(`Invalid client accounts database:\n${formatIssues(parsed.error.issues)}`);
  return parsed.data;
}

async function backupExistingDatabase(): Promise<void> {
  await fs.mkdir(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  try {
    await fs.copyFile(CLIENTS_FILE, path.join(BACKUP_DIR, `clients-${stamp}.json`));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

async function writeDatabase(database: ClientAccountsDatabase): Promise<void> {
  const parsed = clientAccountsDatabaseSchema.safeParse({
    ...database,
    updated_at: new Date().toISOString(),
  });
  if (!parsed.success) throw new Error(`Refusing to save invalid client accounts:\n${formatIssues(parsed.error.issues)}`);

  await fs.mkdir(DATA_DIR, { recursive: true });
  await backupExistingDatabase();
  const temporary = `${CLIENTS_FILE}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporary, `${JSON.stringify(parsed.data, null, 2)}\n`, {
      encoding: "utf8",
      mode: 0o600,
    });
    await fs.rename(temporary, CLIENTS_FILE);
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

export async function readClientAccounts(): Promise<ClientAccount[]> {
  if (needsClientDatabase) return [];
  if (hasClientDatabase) return accounts.list();
  return (await readDatabase()).clients;
}

export async function getClientAccount(id: string): Promise<ClientAccount | undefined> {
  if (hasClientDatabase) return accounts.find("id", id);
  return (await readClientAccounts()).find((account) => account.id === id);
}

export async function findClientAccountByEmail(email: string): Promise<ClientAccount | undefined> {
  const normalized = email.trim().toLowerCase();
  if (hasClientDatabase) return accounts.find("email", normalized);
  return (await readClientAccounts()).find((account) => account.email.toLowerCase() === normalized);
}

export async function clientsForSite(siteId: string): Promise<ClientAccount[]> {
  return (await readClientAccounts()).filter((account) => account.siteId === siteId);
}

export async function createClientAccount(account: ClientAccount): Promise<ClientAccount> {
  if (hasClientDatabase || needsClientDatabase) return accounts.create(account);
  return exclusive(async () => {
    const parsed = clientAccountSchema.safeParse(account);
    if (!parsed.success) throw new Error(`Invalid client account:\n${formatIssues(parsed.error.issues)}`);
    const database = await readDatabase();
    if (database.clients.some((entry) => entry.email.toLowerCase() === parsed.data.email.toLowerCase())) {
      throw new Error("A client account already uses this email address.");
    }
    database.clients.push(parsed.data);
    await writeDatabase(database);
    return parsed.data;
  });
}

export async function createEmployeeClientAccount(account: ClientAccount): Promise<ClientAccount> {
  if (hasClientDatabase || needsClientDatabase) return accounts.createForEmployee(account);
  return exclusive(async () => {
    const parsed = clientAccountSchema.safeParse(account);
    if (!parsed.success) throw new Error(`Invalid client account:\n${formatIssues(parsed.error.issues)}`);
    if (!parsed.data.employeeId) throw new Error("Employee ownership is required.");
    const database = await readDatabase();
    if (database.clients.some((entry) => entry.siteId === parsed.data.siteId)) {
      throw new Error("This site is already assigned. Ask the Master Admin to prepare an unassigned site.");
    }
    if (database.clients.some((entry) => entry.email.toLowerCase() === parsed.data.email.toLowerCase())) {
      throw new Error("A client account already uses this email address.");
    }
    database.clients.push(parsed.data);
    await writeDatabase(database);
    return parsed.data;
  });
}

export async function updateClientAccount(
  id: string,
  mutate: (account: ClientAccount) => ClientAccount,
): Promise<ClientAccount> {
  if (hasClientDatabase || needsClientDatabase) return accounts.update(id, mutate);
  return exclusive(async () => {
    const database = await readDatabase();
    const index = database.clients.findIndex((account) => account.id === id);
    if (index === -1) throw new Error("Client account not found.");
    const updated = clientAccountSchema.safeParse({
      ...mutate(structuredClone(database.clients[index])),
      updatedAt: new Date().toISOString(),
    });
    if (!updated.success) throw new Error(`Invalid client account:\n${formatIssues(updated.error.issues)}`);
    const duplicate = database.clients.find(
      (account) => account.id !== id && account.email.toLowerCase() === updated.data.email.toLowerCase(),
    );
    if (duplicate) throw new Error("A client account already uses this email address.");
    database.clients[index] = updated.data;
    await writeDatabase(database);
    return updated.data;
  });
}

export async function deleteClientAccount(id: string): Promise<void> {
  if (hasClientDatabase || needsClientDatabase) return accounts.remove(id);
  await exclusive(async () => {
    const database = await readDatabase();
    const next = database.clients.filter((account) => account.id !== id);
    if (next.length === database.clients.length) throw new Error("Client account not found.");
    database.clients = next;
    await writeDatabase(database);
  });
}

export async function finalizeAccount(account: ClientAccount, site: import("../sites/types").Site, employee: boolean) {
  const { finalizeSite } = await import("./selection");
  const parsed = clientAccountSchema.parse(account);
  if (hasClientDatabase || needsClientDatabase) return accounts.finalize(parsed, site, employee);
  const { updateSite } = await import("../sites/store");
  return exclusive(async () => {
    const db = await readDatabase();
    if (db.clients.some(c => c.email.toLowerCase() === parsed.email.toLowerCase())) throw Error("Email already in use.");
    const assigned = db.clients.some(c => c.siteId === site.id);
    const saved = await updateSite(site.id, current => finalizeSite(current, parsed, site, employee, assigned));
    db.clients.push(parsed);
    try {
      await writeDatabase(db);
    } catch (error) {
      await updateSite(site.id, current => current.updatedAt === saved.updatedAt ? site : current);
      throw error;
    }
    return parsed;
  });
}

export async function applyDesign(site: import("../sites/types").Site, next: import("../sites/types").Site) {
  const {updateSite} = await import("../sites/store");
  const save = () => updateSite(site.id,current=>{
    if(current.updatedAt !== site.updatedAt) throw Error("Site changed. Refresh before saving.");
    return next;
  });
  if (hasClientDatabase || needsClientDatabase) return save();
  return exclusive(async()=>{
    const db = await readDatabase();
    const affected = db.clients.filter(c=>c.siteId===site.id);
    const saved = await save();
    if (!affected.length) return saved;
    for(const account of affected) {
      account.selectedPlan=saved.plan ?? "custom";
      account.selectedTechnology=siteTechnology(saved);
      account.selectedThemeId=saved.themeId;
    }
    try {await writeDatabase(db);}
    catch (error) {
      await updateSite(site.id,current=>current.updatedAt===saved.updatedAt?site:current);
      throw error;
    }
    return saved;
  });
}
