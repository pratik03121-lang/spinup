import "server-only";
import { liveConversationSchema, type LiveConversation } from "@/lib/chat/live-schema";
import { promises as fs } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { employeeAccountSchema } from "@/lib/employee/schema";
import type { EmployeeAccount } from "@/lib/employee/types";
import { normalizeLead, type Lead } from "@/lib/sites/forms";
import {
  siteSchema,
  sitesDatabaseSchema,
  themeSchema,
  themesDatabaseSchema,
} from "@/lib/sites/schema";
import type { Site, Theme } from "@/lib/sites/types";
import { siteTechnology } from "@/lib/sites/plans";
import { clientAccountSchema } from "./schema";
import type { ClientAccount } from "./types";
import { supportTicketSchema } from "@/lib/support/schema";
import type { SupportTicket } from "@/lib/support/types";
import { notificationSchema } from "@/lib/notifications/schema";
import type { Notification, NotificationInput } from "@/lib/notifications/types";

const url = process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim();
export const hasClientDatabase = Boolean(url);
export const needsClientDatabase = !url && process.env.VERCEL === "1";
export const databaseSetup = "Connect PostgreSQL to this Vercel project, set DATABASE_URL or POSTGRES_URL and redeploy to enable saving sites, themes, client and employee accounts.";

const DATA_DIR = path.join(process.cwd(), "data");
const SITES_SEED_FILE = path.join(DATA_DIR, "sites.json");
const THEMES_SEED_FILE = path.join(DATA_DIR, "themes.json");

let pool: ReturnType<typeof postgres> | undefined;
let initialized: Promise<void> | undefined;

function formatIssues(issues: { path: PropertyKey[]; message: string }[]) {
  return issues
    .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
    .join("\n");
}

async function readSeedJson(file: string): Promise<unknown | null> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function initialize(sql: ReturnType<typeof postgres>) {
  await sql.begin(async tx => {
    // Serialize schema creation and one-time seeding across simultaneous serverless cold starts.
    await tx`select pg_advisory_xact_lock(190041, 718)`;
    await tx`create schema if not exists spinup_private`;
    await tx`create table if not exists spinup_private.clients (
      id text primary key, email text unique not null, account jsonb not null
    )`;
    await tx`create table if not exists spinup_private.employees (
      id text primary key, email text unique not null, account jsonb not null
    )`;
    await tx`create unique index if not exists clients_employee_site_unique
      on spinup_private.clients ((account->>'siteId'))
      where account->>'employeeId' is not null`;
    await tx`create table if not exists spinup_private.sites (
      id text primary key, slug text unique not null, site jsonb not null
    )`;
    await tx`create table if not exists spinup_private.themes (
      id text primary key, theme jsonb not null
    )`;
    await tx`create table if not exists spinup_private.inbox (
      site_id text primary key, entries jsonb not null
    )`;
    await tx`create table if not exists spinup_private.meta (
      key text primary key, value text not null
    )`;
    await tx`create table if not exists spinup_private.audit_logs (
      id text primary key, at text not null, entry jsonb not null
    )`;
    await tx`create table if not exists spinup_private.history (
      entity_type text not null, entity_id text not null, id text not null, created_at text not null,
      record jsonb not null, primary key (entity_type, entity_id, id)
    )`;
    await tx`create index if not exists history_entity_idx
      on spinup_private.history (entity_type, entity_id, created_at desc)`;
    await tx`create table if not exists spinup_private.seo_snapshots (
      site_id text not null, id text not null, created_at text not null,
      snapshot jsonb not null, primary key (site_id, id)
    )`;
    await tx`create index if not exists seo_snapshots_site_idx
      on spinup_private.seo_snapshots (site_id, created_at desc)`;
    await tx`create table if not exists spinup_private.orders (
      site_id text not null, id text not null, created_at text not null,
      ord jsonb not null, primary key (site_id, id)
    )`;
    await tx`create index if not exists orders_site_idx
      on spinup_private.orders (site_id, created_at desc)`;
    await tx`create table if not exists spinup_private.rank_data (
      site_id text primary key, data jsonb not null
    )`;
    await tx`create table if not exists spinup_private.analytics_connections (
      site_id text primary key, connection jsonb not null
    )`;
    await tx`create table if not exists spinup_private.oauth_tokens (
      site_id text not null, provider text not null, token jsonb not null, primary key (site_id, provider)
    )`;
    await tx`create table if not exists spinup_private.analytics_snapshots (
      site_id text not null, date text not null, source text not null, snapshot jsonb not null, primary key (site_id, date, source)
    )`;
    await tx`create table if not exists spinup_private.listing_connections (
      site_id text primary key, connection jsonb not null
    )`;
    await tx`create table if not exists spinup_private.listing_field_states (
      site_id text not null, field text not null, state jsonb not null, primary key (site_id, field)
    )`;
    await tx`create table if not exists spinup_private.listing_sync_runs (
      id text primary key, site_id text not null, started_at text not null, run jsonb not null
    )`;
    await tx`create table if not exists spinup_private.review_requests (
      id text primary key, site_id text not null, token_hash text unique not null, request jsonb not null
    )`;
    await tx`create table if not exists spinup_private.review_records (
      id text primary key, site_id text not null, record jsonb not null
    )`;
    await tx`create table if not exists spinup_private.integration_runs (
      id text primary key, at text not null, run jsonb not null
    )`;
    await tx`create table if not exists spinup_private.website_chats (
      id uuid primary key, site_id text not null, expires_at timestamptz not null, data jsonb not null
    )`;
    await tx`create index if not exists website_chats_site on spinup_private.website_chats (site_id, expires_at)`;
    await tx`create table if not exists spinup_private.support_tickets (
      id text primary key,
      site_id text not null,
      client_account_id text not null,
      status text not null,
      updated_at text not null,
      ticket jsonb not null
    )`;
    await tx`create index if not exists support_tickets_site_idx on spinup_private.support_tickets (site_id, updated_at desc)`;
    await tx`create index if not exists support_tickets_client_idx on spinup_private.support_tickets (client_account_id, updated_at desc)`;
    await tx`create table if not exists spinup_private.notifications (
      id text primary key,
      audience_type text not null,
      audience_id text,
      site_id text,
      type text not null,
      dedupe_key text,
      read_at text,
      created_at text not null,
      notification jsonb not null
    )`;
    await tx`create index if not exists notifications_audience_idx on spinup_private.notifications (audience_type, audience_id, created_at desc)`;
    await tx`create index if not exists notifications_unread_idx on spinup_private.notifications (audience_type, audience_id, read_at)`;
    await tx`create unique index if not exists notifications_dedupe_idx on spinup_private.notifications (dedupe_key) where dedupe_key is not null`;

    const [themesSeeded] = await tx`select value from spinup_private.meta where key = 'themes_seeded'`;
    const rawThemes = await readSeedJson(THEMES_SEED_FILE);
    if (rawThemes) {
      const parsedThemes = themesDatabaseSchema.safeParse(rawThemes);
      if (parsedThemes.success) {
        if (!themesSeeded) {
          const [existing] = await tx`select count(*)::int as count from spinup_private.themes`;
          if ((existing?.count ?? 0) === 0) {
            for (const theme of parsedThemes.data.themes) {
              await tx`insert into spinup_private.themes (id, theme)
                values (${theme.id}, ${JSON.stringify(theme)}::text::jsonb)
                on conflict (id) do nothing`;
            }
          }
          await tx`insert into spinup_private.meta (key, value)
            values ('themes_seeded', '1')
            on conflict (key) do nothing`;
        } else {
          // Ensure newly shipped 2.0 / 3.0 built-in themes appear in already-seeded databases.
          for (const theme of parsedThemes.data.themes) {
            if (theme.builtIn && (theme.tier === "2.0" || theme.tier === "3.0")) {
              await tx`insert into spinup_private.themes (id, theme)
                values (${theme.id}, ${JSON.stringify(theme)}::text::jsonb)
                on conflict (id) do nothing`;
            }
          }
        }
      }
    } else if (!themesSeeded) {
      await tx`insert into spinup_private.meta (key, value)
        values ('themes_seeded', '1')
        on conflict (key) do nothing`;
    }

    const [sitesSeeded] = await tx`select value from spinup_private.meta where key = 'sites_seeded'`;
    const rawSites = await readSeedJson(SITES_SEED_FILE);
    if (rawSites) {
      const parsedSites = sitesDatabaseSchema.safeParse(rawSites);
      if (parsedSites.success) {
        if (!sitesSeeded) {
          const [existing] = await tx`select count(*)::int as count from spinup_private.sites`;
          if ((existing?.count ?? 0) === 0) {
            for (const site of parsedSites.data.sites) {
              await tx`insert into spinup_private.sites (id, slug, site)
                values (${site.id}, ${site.slug}, ${JSON.stringify(site)}::text::jsonb)
                on conflict (id) do nothing`;
            }
          }
        } else {
          // Sync any missing seed sites into already-seeded databases (safe: never overwrites).
          for (const site of parsedSites.data.sites) {
            await tx`insert into spinup_private.sites (id, slug, site)
              values (${site.id}, ${site.slug}, ${JSON.stringify(site)}::text::jsonb)
              on conflict (id) do nothing`;
          }
        }
      }
    }
    if (!sitesSeeded) {
      await tx`insert into spinup_private.meta (key, value)
        values ('sites_seeded', '1')
        on conflict (key) do nothing`;
    }
  });
}

class StoreConflict extends Error {}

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
    if (error instanceof StoreConflict) throw error;
    if (error instanceof postgres.PostgresError && error.code === "23505") {
      if (error.constraint_name?.includes("slug")) {
        throw new Error("A site already uses this slug.");
      }
      if (error.constraint_name?.includes("employees")) {
        throw new Error("An employee account already uses this email address.");
      }
      throw new Error("A client account already uses this email address.");
    }
    // Database diagnostics can include connection details or entire account records.
    throw new Error("Database unavailable. Check the PostgreSQL connection and permissions.");
  }
}

import { finalizeSite } from "./selection";
import { compatible } from "../sites/plans";

export const accounts = {
  finalize: (account: ClientAccount, expected: Site, employee: boolean) => query(async sql =>
    sql.begin(async tx => {
      await tx`select pg_advisory_xact_lock(190041, 719)`;
      await tx`select pg_advisory_xact_lock(hashtextextended(${account.siteId}, 0))`;
      const [row] = await tx`select site from spinup_private.sites where id = ${account.siteId} for update`;
      const [assigned] = await tx`select id from spinup_private.clients where account->>'siteId' = ${account.siteId} limit 1`;
      if (!row) throw new StoreConflict("Site unavailable.");
      const next = siteSchema.parse(finalizeSite(siteSchema.parse(row.site), account, expected, employee, !!assigned));
      const [design] = await tx`select theme from spinup_private.themes where id = ${next.themeId} for share`;
      if (!design || !compatible(next.plan!, themeSchema.parse(design.theme), next.technology)) throw new StoreConflict("Design unavailable.");
      await tx`insert into spinup_private.clients (id, email, account)
        values (${account.id}, ${account.email.toLowerCase()}, ${JSON.stringify(account)}::text::jsonb)`;
      await tx`update spinup_private.sites set site = ${JSON.stringify(next)}::text::jsonb where id = ${next.id}`;
      return account;
    })
  ),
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
  createForEmployee: (account: ClientAccount) => query(async sql =>
    sql.begin(async tx => {
      const data = clientAccountSchema.parse(account);
      if (!data.employeeId) throw new StoreConflict("Employee ownership is required.");
      await tx`select pg_advisory_xact_lock(hashtextextended(${data.siteId}, 0))`;
      const [assigned] = await tx`select id from spinup_private.clients
        where account->>'siteId' = ${data.siteId} limit 1`;
      if (assigned) {
        throw new StoreConflict("This site is already assigned. Ask the Master Admin to prepare an unassigned site.");
      }
      await tx`insert into spinup_private.clients (id, email, account)
        values (${data.id}, ${data.email.toLowerCase()}, ${JSON.stringify(data)}::text::jsonb)`;
      return data;
    })
  ),
  update: (id: string, mutate: (account: ClientAccount) => ClientAccount) => query(async sql =>
    sql.begin(async tx => {
      const [row] = await tx`select account from spinup_private.clients where id = ${id} for update`;
      if (!row) throw new StoreConflict("Client account not found.");
      const current = clientAccountSchema.parse(row.account);
      let next;
      try { next = mutate(current); }
      catch (error) { throw new StoreConflict(error instanceof Error ? error.message : "Client update failed."); }
      const data = clientAccountSchema.parse({ ...next, id, updatedAt: new Date().toISOString() });
      await tx`update spinup_private.clients set email = ${data.email.toLowerCase()},
        account = ${JSON.stringify(data)}::text::jsonb where id = ${id}`;
      return data;
    })
  ),
  remove: (id: string) => query(async sql => {
    const deleted = await sql`delete from spinup_private.clients where id = ${id}`;
    if (!deleted.count) throw new StoreConflict("Client account not found.");
  }),
};

export const employeeAccounts = {
  list: () => query(async sql => {
    const rows = await sql`select account from spinup_private.employees order by account->>'createdAt', id`;
    return rows.map(row => employeeAccountSchema.parse(row.account));
  }),
  find: (key: "id" | "email", value: string) => query(async sql => {
    const [row] = await sql`select account from spinup_private.employees where ${sql(key)} = ${value}`;
    return row ? employeeAccountSchema.parse(row.account) : undefined;
  }),
  create: (employee: EmployeeAccount) => query(async sql => {
    const data = employeeAccountSchema.parse(employee);
    try {
      await sql`insert into spinup_private.employees (id, email, account)
        values (${data.id}, ${data.email.toLowerCase()}, ${JSON.stringify(data)}::text::jsonb)`;
    } catch (error) {
      if (error instanceof postgres.PostgresError && error.code === "23505") {
        throw new StoreConflict("An employee account already uses this email address.");
      }
      throw error;
    }
    return data;
  }),
  update: (id: string, mutate: (employee: EmployeeAccount) => EmployeeAccount) => query(async sql =>
    sql.begin(async tx => {
      const [row] = await tx`select account from spinup_private.employees where id = ${id} for update`;
      if (!row) throw new StoreConflict("Employee account not found.");
      const current = employeeAccountSchema.parse(row.account);
      let next;
      try { next = mutate(current); }
      catch (error) { throw new StoreConflict(error instanceof Error ? error.message : "Employee update failed."); }
      const data = employeeAccountSchema.parse({ ...next, id, updatedAt: new Date().toISOString() });
      try {
        await tx`update spinup_private.employees set email = ${data.email.toLowerCase()},
          account = ${JSON.stringify(data)}::text::jsonb where id = ${id}`;
      } catch (error) {
        if (error instanceof postgres.PostgresError && error.code === "23505") {
          throw new StoreConflict("An employee account already uses this email address.");
        }
        throw error;
      }
      return data;
    })
  ),
  remove: (id: string) => query(async sql => {
    const deleted = await sql`delete from spinup_private.employees where id = ${id}`;
    if (!deleted.count) throw new StoreConflict("Employee account not found.");
  }),
};

export const sitesStore = {
  list: () => query(async sql => {
    const rows = await sql`select site from spinup_private.sites order by site->>'createdAt', id`;
    return rows.map(row => siteSchema.parse(row.site));
  }),
  replaceAll: (sites: Site[]) => query(async sql =>
    sql.begin(async tx => {
      await tx`select pg_advisory_xact_lock(190041, 719)`;
      const parsed = sitesDatabaseSchema.safeParse({
        updated_at: new Date().toISOString(),
        sites,
      });
      if (!parsed.success) {
        throw new StoreConflict(`Refusing to save invalid sites:\n${formatIssues(parsed.error.issues)}`);
      }
      await tx`delete from spinup_private.sites`;
      for (const site of parsed.data.sites) {
        await tx`insert into spinup_private.sites (id, slug, site)
          values (${site.id}, ${site.slug}, ${JSON.stringify(site)}::text::jsonb)`;
      }
      await tx`insert into spinup_private.meta (key, value)
        values ('sites_seeded', '1')
        on conflict (key) do nothing`;
    })
  ),
  upsert: (site: Site) => query(async sql =>
    sql.begin(async tx => {
      await tx`select pg_advisory_xact_lock(190041, 719)`;
      const parsed = siteSchema.safeParse(site);
      if (!parsed.success) throw new StoreConflict(formatIssues(parsed.error.issues));
      const rows = await tx`select site from spinup_private.sites order by site->>'createdAt', id`;
      const all = rows.map(row => siteSchema.parse(row.site));
      const index = all.findIndex(entry => entry.id === parsed.data.id);
      if (all.some(entry => entry.id !== parsed.data.id && entry.slug === parsed.data.slug)) {
        throw new StoreConflict(`Another site already uses the slug "${parsed.data.slug}".`);
      }
      if (index === -1) all.push(parsed.data);
      else all[index] = parsed.data;
      const dbParsed = sitesDatabaseSchema.safeParse({
        updated_at: new Date().toISOString(),
        sites: all,
      });
      if (!dbParsed.success) {
        throw new StoreConflict(formatIssues(dbParsed.error.issues));
      }
      await tx`insert into spinup_private.sites (id, slug, site)
        values (${parsed.data.id}, ${parsed.data.slug}, ${JSON.stringify(parsed.data)}::text::jsonb)
        on conflict (id) do update set slug = excluded.slug, site = excluded.site`;
      return parsed.data;
    })
  ),
  update: (id: string, mutate: (site: Site) => Site) => query(async sql =>
    sql.begin(async tx => {
      await tx`select pg_advisory_xact_lock(190041, 719)`;
      const rows = await tx`select site from spinup_private.sites order by site->>'createdAt', id`;
      const all = rows.map(row => siteSchema.parse(row.site));
      const index = all.findIndex(entry => entry.id === id);
      if (index === -1) throw new StoreConflict("Site not found.");
      let mutated: Site;
      try {
        mutated = { ...mutate(structuredClone(all[index])), updatedAt: new Date().toISOString() };
      } catch (error) {
        throw new StoreConflict(error instanceof Error ? error.message : "Site update failed.");
      }
      const parsed = siteSchema.safeParse(mutated);
      if (!parsed.success) throw new StoreConflict(formatIssues(parsed.error.issues));
      if (all.some(entry => entry.id !== id && entry.slug === parsed.data.slug)) {
        throw new StoreConflict(`Another site already uses the slug "${parsed.data.slug}".`);
      }
      all[index] = parsed.data;
      const dbParsed = sitesDatabaseSchema.safeParse({
        updated_at: new Date().toISOString(),
        sites: all,
      });
      if (!dbParsed.success) {
        throw new StoreConflict(formatIssues(dbParsed.error.issues));
      }
      const before = siteSchema.parse(rows[index].site);
      if (before.themeId !== parsed.data.themeId || before.technology !== parsed.data.technology || before.plan !== parsed.data.plan) {
        const selection = { selectedTechnology: siteTechnology(parsed.data), selectedThemeId: parsed.data.themeId, selectedPlan: parsed.data.plan ?? "custom" };
        await tx`update spinup_private.clients set account = account || ${JSON.stringify(selection)}::text::jsonb
          where account->>'siteId' = ${id}`;
      }
      await tx`update spinup_private.sites set slug = ${parsed.data.slug},
        site = ${JSON.stringify(parsed.data)}::text::jsonb where id = ${id}`;
      return parsed.data;
    })
  ),
  remove: (id: string) => query(async sql =>
    sql.begin(async tx => {
      await tx`select pg_advisory_xact_lock(190041, 719)`;
      const deleted = await tx`delete from spinup_private.sites where id = ${id}`;
      if (!deleted.count) throw new StoreConflict("Site not found.");
      await tx`delete from spinup_private.inbox where site_id = ${id}`;
    })
  ),
};

export const themesStore = {
  list: () => query(async sql => {
    const rows = await sql`select theme from spinup_private.themes order by theme->>'createdAt', id`;
    return rows.map(row => themeSchema.parse(row.theme));
  }),
  replaceAll: (themes: Theme[]) => query(async sql =>
    sql.begin(async tx => {
      await tx`select pg_advisory_xact_lock(190041, 720)`;
      const parsed = themesDatabaseSchema.safeParse({
        updated_at: new Date().toISOString(),
        themes,
      });
      if (!parsed.success) {
        throw new StoreConflict(`Refusing to save invalid themes:\n${formatIssues(parsed.error.issues)}`);
      }
      await tx`delete from spinup_private.themes`;
      for (const theme of parsed.data.themes) {
        await tx`insert into spinup_private.themes (id, theme)
          values (${theme.id}, ${JSON.stringify(theme)}::text::jsonb)`;
      }
      await tx`insert into spinup_private.meta (key, value)
        values ('themes_seeded', '1')
        on conflict (key) do nothing`;
    })
  ),
  upsert: (theme: Theme) => query(async sql =>
    sql.begin(async tx => {
      await tx`select pg_advisory_xact_lock(190041, 720)`;
      const parsed = themeSchema.safeParse(theme);
      if (!parsed.success) throw new StoreConflict(formatIssues(parsed.error.issues));
      await tx`insert into spinup_private.themes (id, theme)
        values (${parsed.data.id}, ${JSON.stringify(parsed.data)}::text::jsonb)
        on conflict (id) do update set theme = excluded.theme`;
      return parsed.data;
    })
  ),
  remove: (id: string) => query(async sql =>
    sql.begin(async tx => {
      await tx`select pg_advisory_xact_lock(190041, 720)`;
      const [row] = await tx`select theme from spinup_private.themes where id = ${id}`;
      if (!row) throw new StoreConflict("Theme not found.");
      const theme = themeSchema.parse(row.theme);
      if (theme.builtIn) throw new StoreConflict("Built-in themes cannot be deleted.");
      const used = await tx`select site->>'clientName' as name from spinup_private.sites where site->>'themeId' = ${id}`;
      if (used.length > 0) {
        throw new StoreConflict(
          `Theme is still used by ${used.map(entry => String(entry.name)).join(", ")}.`,
        );
      }
      await tx`delete from spinup_private.themes where id = ${id}`;
    })
  ),
};

export const inboxStore = {
  read: (siteId: string) => query(async sql => {
    const [row] = await sql`select entries from spinup_private.inbox where site_id = ${siteId}`;
    return row ? (row.entries as Lead[]).map((lead) => normalizeLead(lead, siteId)) : [];
  }),
  change: (siteId: string, edit: (entries: Lead[]) => Lead[]) => query(async sql =>
    sql.begin(async tx => {
      await tx`select pg_advisory_xact_lock(hashtextextended(${`inbox:${siteId}`}, 0))`;
      const [row] = await tx`select entries from spinup_private.inbox where site_id = ${siteId} for update`;
      const entries = row ? (row.entries as Lead[]).map((lead) => normalizeLead(lead, siteId)) : [];
      let next: Lead[];
      try {
        next = edit(entries);
      } catch (error) {
        throw new StoreConflict(error instanceof Error ? error.message : "Inbox update failed.");
      }
      if (next === entries) return;
      if (!next.length) {
        await tx`delete from spinup_private.inbox where site_id = ${siteId}`;
        return;
      }
      await tx`insert into spinup_private.inbox (site_id, entries)
        values (${siteId}, ${JSON.stringify(next)}::text::jsonb)
        on conflict (site_id) do update set entries = excluded.entries`;
    })
  ),
};

export const historyStore = {
  append: (record: { id: string; entityType: string; entityId: string; createdAt: string; [key: string]: unknown }, keepIds: string[]) => query(async sql => {
    await sql`insert into spinup_private.history (entity_type, entity_id, id, created_at, record)
      values (${record.entityType}, ${record.entityId}, ${record.id}, ${record.createdAt}, ${JSON.stringify(record)}::text::jsonb)
      on conflict (entity_type, entity_id, id) do nothing`;
    if (keepIds.length) {
      await sql`delete from spinup_private.history
        where entity_type = ${record.entityType} and entity_id = ${record.entityId} and id <> all(${keepIds}::text[])`;
    }
  }),
  list: (entityType: string, entityId: string, limit: number) => query(async sql => {
    const rows = await sql`select record from spinup_private.history
      where entity_type = ${entityType} and entity_id = ${entityId}
      order by created_at desc limit ${limit}`;
    return rows.map((row) => row.record as never);
  }),
};

export const seoHistoryStore = {
  append: (snapshot: { id: string; siteId: string; createdAt: string; [key: string]: unknown }) => query(async sql => {
    await sql`insert into spinup_private.seo_snapshots (site_id, id, created_at, snapshot)
      values (${snapshot.siteId}, ${snapshot.id}, ${snapshot.createdAt}, ${JSON.stringify(snapshot)}::text::jsonb)
      on conflict (site_id, id) do nothing`;
  }),
  list: (siteId: string, limit: number) => query(async sql => {
    const rows = await sql`select snapshot from spinup_private.seo_snapshots
      where site_id = ${siteId} order by created_at desc limit ${limit}`;
    return rows.map((row) => row.snapshot as never);
  }),
};

export const ordersStore = {
  put: (order: { id: string; siteId: string; createdAt: string; [key: string]: unknown }) => query(async sql => {
    await sql`insert into spinup_private.orders (site_id, id, created_at, ord)
      values (${order.siteId}, ${order.id}, ${order.createdAt}, ${JSON.stringify(order)}::text::jsonb)
      on conflict (site_id, id) do update set ord = excluded.ord`;
  }),
  list: (siteId: string) => query(async sql => {
    const rows = await sql`select ord from spinup_private.orders
      where site_id = ${siteId} order by created_at desc limit 1000`;
    return rows.map((row) => row.ord as never);
  }),
};

export const rankStore = {
  read: (siteId: string) => query(async sql => {
    const [row] = await sql`select data from spinup_private.rank_data where site_id = ${siteId}`;
    const data = row?.data as { keywords?: unknown; snapshots?: unknown } | undefined;
    return {
      keywords: Array.isArray(data?.keywords) ? (data.keywords as never[]) : [],
      snapshots: Array.isArray(data?.snapshots) ? (data.snapshots as never[]) : [],
    } as never;
  }),
  write: (siteId: string, data: unknown) => query(async sql => {
    await sql`insert into spinup_private.rank_data (site_id, data)
      values (${siteId}, ${JSON.stringify(data)}::text::jsonb)
      on conflict (site_id) do update set data = excluded.data`;
  }),
};

export const auditStore = {
  append: (entry: { id: string; at: string; [key: string]: unknown }) => query(async sql => {
    await sql`insert into spinup_private.audit_logs (id, at, entry)
      values (${entry.id}, ${entry.at}, ${JSON.stringify(entry)}::text::jsonb)
      on conflict (id) do nothing`;
  }),
  list: (limit: number) => query(async sql => {
    const rows = await sql`select entry from spinup_private.audit_logs order by at desc limit ${limit}`;
    return rows.map((row) => row.entry as { id: string; at: string; actorType: "admin" | "employee" | "client" | "system"; actorId: string; action: string; entityType: string; entityId: string; summary: string });
  }),
};

export const analyticsPgStore = {
  getConnection: (siteId: string) => query(async sql => { const [r] = await sql`select connection from spinup_private.analytics_connections where site_id=${siteId}`; return (r?.connection as any) ?? null; }),
  saveConnection: (value: any) => query(async sql => { await sql`insert into spinup_private.analytics_connections (site_id, connection) values (${value.siteId}, ${JSON.stringify(value)}::text::jsonb) on conflict (site_id) do update set connection=excluded.connection`; return value; }),
  listConnections: () => query(async sql => { const rows = await sql`select connection from spinup_private.analytics_connections`; return rows.map((r:any)=>r.connection); }),
  getToken: (siteId: string, provider: string) => query(async sql => { const [r] = await sql`select token from spinup_private.oauth_tokens where site_id=${siteId} and provider=${provider}`; return (r?.token as any) ?? null; }),
  saveToken: (value: any) => query(async sql => { await sql`insert into spinup_private.oauth_tokens (site_id, provider, token) values (${value.siteId}, ${value.provider}, ${JSON.stringify(value)}::text::jsonb) on conflict (site_id, provider) do update set token=excluded.token`; return value; }),
  deleteToken: (siteId: string, provider: string) => query(async sql => { await sql`delete from spinup_private.oauth_tokens where site_id=${siteId} and provider=${provider}`; }),
  listSnapshots: (siteId: string, days: number) => query(async sql => { const cutoff = new Date(Date.now()-days*86400000).toISOString().slice(0,10); const rows = await sql`select snapshot from spinup_private.analytics_snapshots where site_id=${siteId} and date>=${cutoff} order by date asc`; return rows.map((r:any)=>r.snapshot); }),
  upsertSnapshots: (items: any[]) => query(async sql => { for (const item of items) { await sql`insert into spinup_private.analytics_snapshots (site_id, date, source, snapshot) values (${item.siteId}, ${item.date}, ${item.source}, ${JSON.stringify(item)}::text::jsonb) on conflict (site_id, date, source) do update set snapshot=excluded.snapshot`; } }),
};

export const listingsPgStore = {
  getConnection: (siteId: string) => query(async sql => { const [r] = await sql`select connection from spinup_private.listing_connections where site_id=${siteId}`; return (r?.connection as any) ?? null; }),
  saveConnection: (value: any) => query(async sql => { await sql`insert into spinup_private.listing_connections (site_id, connection) values (${value.siteId}, ${JSON.stringify(value)}::text::jsonb) on conflict (site_id) do update set connection=excluded.connection`; return value; }),
  listFieldStates: (siteId: string) => query(async sql => { const rows = await sql`select state from spinup_private.listing_field_states where site_id=${siteId}`; return rows.map((r:any)=>r.state); }),
  saveFieldStates: (siteId: string, states: any[]) => query(async sql => { for (const s of states) { await sql`insert into spinup_private.listing_field_states (site_id, field, state) values (${siteId}, ${s.field}, ${JSON.stringify(s)}::text::jsonb) on conflict (site_id, field) do update set state=excluded.state`; } }),
  addRun: (run: any) => query(async sql => { await sql`insert into spinup_private.listing_sync_runs (id, site_id, started_at, run) values (${run.id}, ${run.siteId}, ${run.startedAt}, ${JSON.stringify(run)}::text::jsonb) on conflict (id) do nothing`; }),
  listRuns: (siteId: string) => query(async sql => { const rows = await sql`select run from spinup_private.listing_sync_runs where site_id=${siteId} order by started_at desc limit 50`; return rows.map((r:any)=>r.run); }),
};

export const reviewsPgStore = {
  listRequests: (siteId: string) => query(async sql => { const rows = await sql`select request from spinup_private.review_requests where site_id=${siteId} order by request->>'createdAt' desc`; return rows.map((r:any)=>r.request); }),
  saveRequest: (value: any) => query(async sql => { await sql`insert into spinup_private.review_requests (id, site_id, token_hash, request) values (${value.id}, ${value.siteId}, ${value.tokenHash}, ${JSON.stringify(value)}::text::jsonb) on conflict (id) do update set request=excluded.request`; return value; }),
  getRequestByTokenHash: (tokenHash: string) => query(async sql => { const [r] = await sql`select request from spinup_private.review_requests where token_hash=${tokenHash}`; return (r?.request as any) ?? null; }),
  markOpened: (tokenHash: string) => query(async sql => { const [r] = await sql`select request from spinup_private.review_requests where token_hash=${tokenHash}`; if (!r) return; const req = r.request as any; if (req.openedAt) return; req.openedAt = new Date().toISOString(); req.status = 'opened'; await sql`update spinup_private.review_requests set request=${JSON.stringify(req)}::text::jsonb where token_hash=${tokenHash}`; }),
  listRecords: (siteId: string) => query(async sql => { const rows = await sql`select record from spinup_private.review_records where site_id=${siteId} order by record->>'publishedAt' desc`; return rows.map((r:any)=>r.record); }),
  saveRecord: (value: any) => query(async sql => { await sql`insert into spinup_private.review_records (id, site_id, record) values (${value.id}, ${value.siteId}, ${JSON.stringify(value)}::text::jsonb) on conflict (id) do update set record=excluded.record`; return value; }),
};

export const integrationRunsStore = {
  append: (entry: any) => query(async sql => { await sql`insert into spinup_private.integration_runs (id, at, run) values (${entry.id}, ${entry.at}, ${JSON.stringify(entry)}::text::jsonb) on conflict (id) do nothing`; }),
  list: (limit: number) => query(async sql => { const rows = await sql`select run from spinup_private.integration_runs order by at desc limit ${limit}`; return rows.map((r:any)=>r.run); }),
};

export const supportStore = {
  list: () => query(async sql => {
    const rows = await sql`select ticket from spinup_private.support_tickets order by updated_at desc, id desc`;
    return rows.map((row) => supportTicketSchema.parse(row.ticket));
  }),
  get: (id: string) => query(async sql => {
    const [row] = await sql`select ticket from spinup_private.support_tickets where id = ${id}`;
    return row ? supportTicketSchema.parse(row.ticket) : undefined;
  }),
  create: (ticket: SupportTicket) => query(async sql => {
    const data = supportTicketSchema.parse(ticket);
    await sql`insert into spinup_private.support_tickets (id, site_id, client_account_id, status, updated_at, ticket)
      values (${data.id}, ${data.siteId}, ${data.clientAccountId}, ${data.status}, ${data.updatedAt}, ${JSON.stringify(data)}::text::jsonb)`;
    return data;
  }),
  update: (id: string, mutate: (ticket: SupportTicket) => SupportTicket) => query(async sql =>
    sql.begin(async tx => {
      const [row] = await tx`select ticket from spinup_private.support_tickets where id = ${id} for update`;
      if (!row) throw new StoreConflict("Support ticket not found.");
      const current = supportTicketSchema.parse(row.ticket);
      let next: SupportTicket;
      try { next = mutate(current); }
      catch (error) { throw new StoreConflict(error instanceof Error ? error.message : "Support ticket update failed."); }
      const data = supportTicketSchema.parse({ ...next, id, updatedAt: new Date().toISOString() });
      await tx`update spinup_private.support_tickets
        set site_id = ${data.siteId}, client_account_id = ${data.clientAccountId}, status = ${data.status}, updated_at = ${data.updatedAt}, ticket = ${JSON.stringify(data)}::text::jsonb
        where id = ${id}`;
      return data;
    })
  ),
};

export const notificationsStore = {
  createMany: (items: Notification[]) => query(async sql => {
    const created: Notification[] = [];
    for (const item of items) {
      const data = notificationSchema.parse(item);
      const rows = await sql`insert into spinup_private.notifications
        (id, audience_type, audience_id, site_id, type, dedupe_key, read_at, created_at, notification)
        values (${data.id}, ${data.audienceType}, ${data.audienceId}, ${data.siteId}, ${data.type}, ${data.dedupeKey ?? null}, ${data.readAt}, ${data.createdAt}, ${JSON.stringify(data)}::text::jsonb)
        on conflict do nothing
        returning notification`;
      if (rows[0]) created.push(notificationSchema.parse(rows[0].notification));
    }
    return created;
  }),
  list: (q: { audienceType: Notification["audienceType"]; audienceId?: string | null; unreadOnly?: boolean; limit?: number }) => query(async sql => {
    const limit = Math.min(Math.max(q.limit ?? 20, 1), 100);
    const rows = q.audienceType === "admin"
      ? (q.unreadOnly
        ? await sql`select notification from spinup_private.notifications where audience_type='admin' and audience_id is null and read_at is null order by created_at desc limit ${limit}`
        : await sql`select notification from spinup_private.notifications where audience_type='admin' and audience_id is null order by created_at desc limit ${limit}`)
      : (q.unreadOnly
        ? await sql`select notification from spinup_private.notifications where audience_type=${q.audienceType} and audience_id=${q.audienceId ?? ""} and read_at is null order by created_at desc limit ${limit}`
        : await sql`select notification from spinup_private.notifications where audience_type=${q.audienceType} and audience_id=${q.audienceId ?? ""} order by created_at desc limit ${limit}`);
    return rows.map((row) => notificationSchema.parse(row.notification));
  }),
  countUnread: (q: { audienceType: Notification["audienceType"]; audienceId?: string | null }) => query(async sql => {
    const rows = q.audienceType === "admin"
      ? await sql`select count(*)::int as count from spinup_private.notifications where audience_type='admin' and audience_id is null and read_at is null`
      : await sql`select count(*)::int as count from spinup_private.notifications where audience_type=${q.audienceType} and audience_id=${q.audienceId ?? ""} and read_at is null`;
    return Number(rows[0]?.count ?? 0);
  }),
  markRead: (q: { audienceType: Notification["audienceType"]; audienceId?: string | null; id: string }) => query(async sql => {
    const now = new Date().toISOString();
    if (q.audienceType === "admin") {
      await sql`update spinup_private.notifications set read_at=${now}, notification = jsonb_set(notification, '{readAt}', to_jsonb(${now}::text), true)
        where id=${q.id} and audience_type='admin' and audience_id is null and read_at is null`;
    } else {
      await sql`update spinup_private.notifications set read_at=${now}, notification = jsonb_set(notification, '{readAt}', to_jsonb(${now}::text), true)
        where id=${q.id} and audience_type=${q.audienceType} and audience_id=${q.audienceId ?? ""} and read_at is null`;
    }
  }),
  markAllRead: (q: { audienceType: Notification["audienceType"]; audienceId?: string | null }) => query(async sql => {
    const now = new Date().toISOString();
    if (q.audienceType === "admin") {
      await sql`update spinup_private.notifications set read_at=${now}, notification = jsonb_set(notification, '{readAt}', to_jsonb(${now}::text), true)
        where audience_type='admin' and audience_id is null and read_at is null`;
    } else {
      await sql`update spinup_private.notifications set read_at=${now}, notification = jsonb_set(notification, '{readAt}', to_jsonb(${now}::text), true)
        where audience_type=${q.audienceType} and audience_id=${q.audienceId ?? ""} and read_at is null`;
    }
  }),
};

export const websiteChatStore = {
  list(siteId?:string) {
    return query(async sql=>{
      await sql`delete from spinup_private.website_chats where expires_at <= now()`;
      const rows=await sql`select data from spinup_private.website_chats
        where ${siteId ?? null}::text is null or site_id=${siteId ?? null}
        order by case data->>'state' when 'waiting' then 0 when 'open' then 1 else 2 end, data->>'createdAt' desc limit 200`;
      return rows.map(row=>liveConversationSchema.parse(row.data));
    });
  },
  get(id:string) {
    return query(async sql=>{
      const [row]=await sql`select data from spinup_private.website_chats where id=${id} and expires_at>now()`;
      return row?liveConversationSchema.parse(row.data):undefined;
    });
  },
  create(chat:LiveConversation) {
    return query(sql=>sql.begin(async tx=>{
      await tx`select pg_advisory_xact_lock(hashtext(${"website-chat:"+chat.siteId}))`;
      await tx`delete from spinup_private.website_chats where expires_at <= now()`;
      const [row]=await tx`select count(*) filter (where data->>'state' <> 'closed')::int as total,
        count(*) filter (where data->>'createdAt' >= ${new Date(Date.now()-60_000).toISOString()})::int as recent
        from spinup_private.website_chats where site_id=${chat.siteId}`;
      if(row.total>=100 || row.recent>=10) throw new StoreConflict("Chat is busy. Try again later.");
      const data=liveConversationSchema.parse(chat);
      await tx`insert into spinup_private.website_chats(id,site_id,expires_at,data)
        values (${data.id},${data.siteId},${data.expiresAt},${tx.json(data)})`;
    }));
  },
  update(id:string, mutate:(chat:LiveConversation)=>LiveConversation) {
    return query(sql=>sql.begin(async tx=>{
      const [row]=await tx`select data from spinup_private.website_chats where id=${id} and expires_at>now() for update`;
      if(!row) throw new StoreConflict("This chat has expired.");
      const after=liveConversationSchema.parse(mutate(liveConversationSchema.parse(row.data)));
      await tx`update spinup_private.website_chats set data=${tx.json(after)} where id=${id}`;
      return after;
    }));
  },
};
