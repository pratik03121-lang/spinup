import "server-only";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { employeeAccounts as postgresAccounts, hasClientDatabase, needsClientDatabase } from "@/lib/client/postgres";
import { employeeAccountsDatabaseSchema, employeeAccountSchema } from "./schema";
import type { EmployeeAccount, EmployeeAccountsDatabase } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const EMPLOYEES_FILE = path.join(DATA_DIR, "employees.json");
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

async function readDatabase(): Promise<EmployeeAccountsDatabase> {
  let raw: unknown;
  try {
    raw = JSON.parse(await fs.readFile(EMPLOYEES_FILE, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { updated_at: new Date().toISOString(), employees: [] };
    }
    throw error;
  }
  const parsed = employeeAccountsDatabaseSchema.safeParse(raw);
  if (!parsed.success) throw new Error(`Invalid employee accounts database:\n${formatIssues(parsed.error.issues)}`);
  return parsed.data;
}

async function backupExistingDatabase(): Promise<void> {
  await fs.mkdir(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  try {
    await fs.copyFile(EMPLOYEES_FILE, path.join(BACKUP_DIR, `employees-${stamp}.json`));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

async function writeDatabase(database: EmployeeAccountsDatabase): Promise<void> {
  const parsed = employeeAccountsDatabaseSchema.safeParse({
    ...database,
    updated_at: new Date().toISOString(),
  });
  if (!parsed.success) throw new Error(`Refusing to save invalid employee accounts:\n${formatIssues(parsed.error.issues)}`);

  await fs.mkdir(DATA_DIR, { recursive: true });
  await backupExistingDatabase();
  const temporary = `${EMPLOYEES_FILE}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporary, `${JSON.stringify(parsed.data, null, 2)}\n`, {
      encoding: "utf8",
      mode: 0o600,
    });
    await fs.rename(temporary, EMPLOYEES_FILE);
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

export async function readEmployeeAccounts(): Promise<EmployeeAccount[]> {
  if (needsClientDatabase) return [];
  if (hasClientDatabase) return postgresAccounts.list();
  return (await readDatabase()).employees;
}

export async function getEmployeeAccount(id: string): Promise<EmployeeAccount | undefined> {
  if (needsClientDatabase) return undefined;
  if (hasClientDatabase) return postgresAccounts.find("id", id);
  return (await readEmployeeAccounts()).find((employee) => employee.id === id);
}

export async function findEmployeeAccountByEmail(email: string): Promise<EmployeeAccount | undefined> {
  const normalized = email.trim().toLowerCase();
  if (needsClientDatabase) return undefined;
  if (hasClientDatabase) return postgresAccounts.find("email", normalized);
  return (await readEmployeeAccounts()).find((employee) => employee.email.toLowerCase() === normalized);
}

export async function createEmployeeAccount(employee: EmployeeAccount): Promise<EmployeeAccount> {
  if (hasClientDatabase || needsClientDatabase) return postgresAccounts.create(employee);
  return exclusive(async () => {
    const parsed = employeeAccountSchema.safeParse(employee);
    if (!parsed.success) throw new Error(`Invalid employee account:\n${formatIssues(parsed.error.issues)}`);
    const database = await readDatabase();
    if (database.employees.some((entry) => entry.email.toLowerCase() === parsed.data.email.toLowerCase())) {
      throw new Error("An employee account already uses this email address.");
    }
    database.employees.push(parsed.data);
    await writeDatabase(database);
    return parsed.data;
  });
}

export async function updateEmployeeAccount(
  id: string,
  mutate: (employee: EmployeeAccount) => EmployeeAccount,
): Promise<EmployeeAccount> {
  if (hasClientDatabase || needsClientDatabase) return postgresAccounts.update(id, mutate);
  return exclusive(async () => {
    const database = await readDatabase();
    const index = database.employees.findIndex((employee) => employee.id === id);
    if (index === -1) throw new Error("Employee account not found.");
    const updated = employeeAccountSchema.safeParse({
      ...mutate(structuredClone(database.employees[index])),
      updatedAt: new Date().toISOString(),
    });
    if (!updated.success) throw new Error(`Invalid employee account:\n${formatIssues(updated.error.issues)}`);
    const duplicate = database.employees.find(
      (entry) => entry.id !== id && entry.email.toLowerCase() === updated.data.email.toLowerCase(),
    );
    if (duplicate) throw new Error("An employee account already uses this email address.");
    database.employees[index] = updated.data;
    await writeDatabase(database);
    return updated.data;
  });
}

export async function deleteEmployeeAccount(id: string): Promise<void> {
  if (hasClientDatabase || needsClientDatabase) return postgresAccounts.remove(id);
  await exclusive(async () => {
    const database = await readDatabase();
    const next = database.employees.filter((employee) => employee.id !== id);
    if (next.length === database.employees.length) throw new Error("Employee account not found.");
    database.employees = next;
    await writeDatabase(database);
  });
}
