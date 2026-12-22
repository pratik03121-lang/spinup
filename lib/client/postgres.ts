import "server-only";
import postgres from "postgres";
import { clientAccountSchema } from "./schema";
import type { ClientAccount } from "./types";

const url = process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim();
export const hasClientDatabase = Boolean(url);
export const needsClientDatabase = !url && process.env.VERCEL === "1";
export const databaseSetup = "Connect PostgreSQL to this Vercel project, set DATABASE_URL or POSTGRES_URL and redeploy to enable client accounts.";

let pool: ReturnType<typeof postgres> | undefined;
let initialized: Promise<void> | undefined;

async function initialize(sql: ReturnType<typeof postgres>) {
  await sql.begin(async tx => {
    // Serialize schema creation across simultaneous serverless cold starts.
    await tx`select pg_advisory_xact_lock(190041, 718)`;
    await tx`create schema if not exists spinup_private`;
    await tx`create table if not exists spinup_private.clients (
      id text primary key, email text unique not null, account jsonb not null
    )`;
  });
}

class ClientConflict extends Error {}

async function query<T>(run: (sql: ReturnType<typeof postgres>) => Promise<T>): Promise<T> {
  if (!url) throw new Error(databaseSetup);
  try {
    pool ??= postgres(url, {
      max: 3, idle_timeout: 10, connect_timeout: 8, prepare: false,
      onnotice: () => {},
      ...(process.env.VERCEL === "1" ? { ssl: "verify-full" as const } : {}),
    });
    initialized ??= initialize(pool).catch(error => { initialized = undefined; throw error; });
    await initialized;
    return await run(pool);
  } catch (error) {
    if (error instanceof ClientConflict) throw error;
    if (error instanceof postgres.PostgresError && error.code === "23505") {
      throw new Error("A client account already uses this email address.");
    }
    // Database diagnostics can include connection details or entire account records.
    throw new Error("Client database unavailable. Check the PostgreSQL connection and permissions.");
  }
}

export const accounts = {
  list: () => query(async sql => {
    const rows = await sql`select account from spinup_private.clients order by account->>'createdAt', id`;
    return rows.map(row => clientAccountSchema.parse(row.account));
  }),
  find: (key: "id" | "email", value: string) => query(async sql => {
    const [row] = await sql`select account from spinup_private.clients where ${sql(key)} = ${value}`;
    return row ? clientAccountSchema.parse(row.account) : undefined;
  }),
  create: (account: ClientAccount) => query(async sql => {
    const data = clientAccountSchema.parse(account);
    await sql`insert into spinup_private.clients (id, email, account)
      values (${data.id}, ${data.email.toLowerCase()}, ${JSON.stringify(data)}::text::jsonb)`;
    return data;
  }),
  update: (id: string, mutate: (account: ClientAccount) => ClientAccount) => query(async sql =>
    sql.begin(async tx => {
      const [row] = await tx`select account from spinup_private.clients where id = ${id} for update`;
      if (!row) throw new ClientConflict("Client account not found.");
      const current = clientAccountSchema.parse(row.account);
      let next;
      try { next = mutate(current); }
      catch (error) { throw new ClientConflict(error instanceof Error ? error.message : "Client update failed."); }
      const data = clientAccountSchema.parse({ ...next, id, updatedAt: new Date().toISOString() });
      await tx`update spinup_private.clients set email = ${data.email.toLowerCase()},
        account = ${JSON.stringify(data)}::text::jsonb where id = ${id}`;
      return data;
    })
  ),
  remove: (id: string) => query(async sql => {
    const deleted = await sql`delete from spinup_private.clients where id = ${id}`;
    if (!deleted.count) throw new ClientConflict("Client account not found.");
  }),
};
