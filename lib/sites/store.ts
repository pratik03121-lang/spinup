import { promises as fs } from "node:fs";
import path from "node:path";
import {
  databaseSetup,
  hasClientDatabase,
  inboxStore,
  needsClientDatabase,
  sitesStore,
  themesStore,
} from "@/lib/client/postgres";
import {
  sitesDatabaseSchema,
  themeSchema,
  themesDatabaseSchema,
  siteSchema,
} from "@/lib/sites/schema";
import type {
  Site,
  SitePage,
  SitesDatabase,
  Theme,
  ThemesDatabase,
} from "@/lib/sites/types";
import { SITE_URL } from "@/lib/site";
import { createHash, randomUUID } from "node:crypto";
import type { Lead } from "./forms";

const DATA_DIR = path.join(process.cwd(), "data");
const SITES_FILE = path.join(DATA_DIR, "sites.json");
const THEMES_FILE = path.join(DATA_DIR, "themes.json");
const BACKUP_DIR = path.join(DATA_DIR, ".backups");

let writeQueue: Promise<unknown> = Promise.resolve();

function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(work, work);
  writeQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function readJson(file: string): Promise<unknown> {
  const text = await fs.readFile(file, "utf8");
  return JSON.parse(text);
}

function formatIssues(issues: { path: PropertyKey[]; message: string }[]) {
  return issues
    .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
    .join("\n");
}

export async function readThemes(): Promise<Theme[]> {
  if (hasClientDatabase) return themesStore.list();
  const raw = await readJson(THEMES_FILE);
  const parsed = themesDatabaseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Invalid theme database:\n${formatIssues(parsed.error.issues)}`);
  }
  return parsed.data.themes;
}

export async function readSites(): Promise<Site[]> {
  if (hasClientDatabase) return sitesStore.list();
  const raw = await readJson(SITES_FILE);
  const parsed = sitesDatabaseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Invalid site database:\n${formatIssues(parsed.error.issues)}`);
  }
  return parsed.data.sites;
}

export async function getSite(id: string): Promise<Site | undefined> {
  const sites = await readSites();
  return sites.find((site) => site.id === id || site.slug === id);
}

export async function getSiteBySlug(slug: string): Promise<Site | undefined> {
  const sites = await readSites();
  return sites.find((site) => site.slug === slug);
}

export async function getPublishedSiteBySlug(slug: string): Promise<Site | undefined> {
  const sites = await readSites();
  return sites.find((site) => site.slug === slug && site.status === "published");
}

export function normaliseHost(host: string): string {
  return host
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "")
    .replace(/^www\./, "")
    .replace(/\.$/, "");
}

export async function findSiteByDomain(host: string): Promise<Site | undefined> {
  const target = normaliseHost(host);
  if (!target) return undefined;
  const sites = await readSites();
  return sites.find((site) =>
    site.domains.some((domain) => normaliseHost(domain) === target),
  );
}

export async function getTheme(id: string): Promise<Theme | undefined> {
  const themes = await readThemes();
  return themes.find((theme) => theme.id === id);
}

export async function getThemeOrFallback(id: string): Promise<Theme> {
  const themes = await readThemes();
  return themes.find((theme) => theme.id === id) ?? themes[0];
}

async function backup(file: string) {
  try {
    await fs.mkdir(BACKUP_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const name = path.basename(file, ".json");
    await fs.copyFile(file, path.join(BACKUP_DIR, `${name}-${stamp}.json`));
  } catch {
    // A missing file has nothing to back up.
  }
}

async function writeJsonAtomic(file: string, data: unknown) {
  await backup(file);
  const temp = `${file}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temp, `${JSON.stringify(data, null, 2)}\n`, "utf8");
    await fs.rename(temp, file);
  } finally {
    await fs.rm(temp, { force: true });
  }
}

export async function writeSites(sites: Site[]): Promise<void> {
  if (needsClientDatabase) throw new Error(databaseSetup);
  if (hasClientDatabase) return sitesStore.replaceAll(sites);
  await exclusive(async () => {
    const parsed = sitesDatabaseSchema.safeParse({
      updated_at: new Date().toISOString(),
      sites,
    });
    if (!parsed.success) {
      throw new Error(`Refusing to save invalid sites:\n${formatIssues(parsed.error.issues)}`);
    }
    await writeJsonAtomic(SITES_FILE, parsed.data);
  });
}

export async function writeThemes(themes: Theme[]): Promise<void> {
  if (needsClientDatabase) throw new Error(databaseSetup);
  if (hasClientDatabase) return themesStore.replaceAll(themes);
  await exclusive(async () => {
    const parsed = themesDatabaseSchema.safeParse({
      updated_at: new Date().toISOString(),
      themes,
    });
    if (!parsed.success) {
      throw new Error(`Refusing to save invalid themes:\n${formatIssues(parsed.error.issues)}`);
    }
    await writeJsonAtomic(THEMES_FILE, parsed.data);
  });
}

export async function upsertSite(site: Site): Promise<Site> {
  if (needsClientDatabase) throw new Error(databaseSetup);
  if (hasClientDatabase) return sitesStore.upsert(site);
  const parsed = siteSchema.safeParse(site);
  if (!parsed.success) {
    throw new Error(formatIssues(parsed.error.issues));
  }
  const sites = await readSites();
  const index = sites.findIndex((entry) => entry.id === parsed.data.id);
  if (index === -1) {
    sites.push(parsed.data);
  } else {
    sites[index] = parsed.data;
  }
  await writeSites(sites);
  return parsed.data;
}

export async function updateSite(
  id: string,
  mutate: (site: Site) => Site,
): Promise<Site> {
  if (needsClientDatabase) throw new Error(databaseSetup);
  if (hasClientDatabase) return sitesStore.update(id, mutate);
  return exclusive(async () => {
    const sites = await readSites();
    const index = sites.findIndex((site) => site.id === id);
    if (index === -1) throw new Error("Site not found.");
    const next = { ...mutate(structuredClone(sites[index])), updatedAt: new Date().toISOString() };
    const parsed = siteSchema.safeParse(next);
    if (!parsed.success) {
      throw new Error(formatIssues(parsed.error.issues));
    }
    sites[index] = parsed.data;
    const database = sitesDatabaseSchema.parse({updated_at:new Date().toISOString(),sites});
    await writeJsonAtomic(SITES_FILE,database);
    return parsed.data;
  });
}

export async function deleteSite(id: string): Promise<void> {
  if (needsClientDatabase) throw new Error(databaseSetup);
  if (hasClientDatabase) return sitesStore.remove(id);
  const sites = await readSites();
  const next = sites.filter((site) => site.id !== id);
  if (next.length === sites.length) throw new Error("Site not found.");
  await writeSites(next);
  await exclusive(() => fs.rm(inboxPath(id), { force: true }));
}

// Visitor data stays out of the site payloads, site copies and content backups.
function inboxPath(id: string) {
  return path.join(DATA_DIR, "inbox", `${createHash("sha256").update(id).digest("hex")}.json`);
}

export async function readInbox(id: string): Promise<Lead[]> {
  if (hasClientDatabase) return inboxStore.read(id);
  try { return await readJson(inboxPath(id)) as Lead[]; }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

export function changeInbox(id: string, edit: (entries: Lead[]) => Lead[]) {
  if (needsClientDatabase) return Promise.reject(new Error(databaseSetup));
  if (hasClientDatabase) return inboxStore.change(id, edit);
  return exclusive(async () => {
    const entries = await readInbox(id);
    const next = edit(entries);
    if (next === entries) return;
    const file = inboxPath(id);
    if (!next.length) return fs.rm(file, { force: true });
    await fs.mkdir(path.dirname(file), { recursive: true });
    const temp = `${file}.${randomUUID()}.tmp`;
    try {
      await fs.writeFile(temp, JSON.stringify(next), { mode: 0o600 });
      await fs.rename(temp, file);
    } finally { await fs.rm(temp, { force: true }); }
  });
}

export async function upsertTheme(theme: Theme): Promise<Theme> {
  if (needsClientDatabase) throw new Error(databaseSetup);
  if (hasClientDatabase) return themesStore.upsert(theme);
  const parsed = themeSchema.safeParse(theme);
  if (!parsed.success) {
    throw new Error(formatIssues(parsed.error.issues));
  }
  const themes = await readThemes();
  const index = themes.findIndex((entry) => entry.id === parsed.data.id);
  if (index === -1) {
    themes.push(parsed.data);
  } else {
    themes[index] = parsed.data;
  }
  await writeThemes(themes);
  return parsed.data;
}

export async function deleteTheme(id: string): Promise<void> {
  if (needsClientDatabase) throw new Error(databaseSetup);
  if (hasClientDatabase) return themesStore.remove(id);
  const themes = await readThemes();
  const theme = themes.find((entry) => entry.id === id);
  if (!theme) throw new Error("Theme not found.");
  if (theme.builtIn) throw new Error("Built-in themes cannot be deleted.");
  const sites = await readSites();
  const used = sites.filter((site) => site.themeId === id);
  if (used.length > 0) {
    throw new Error(
      `Theme is still used by ${used.map((site) => site.clientName).join(", ")}.`,
    );
  }
  await writeThemes(themes.filter((entry) => entry.id !== id));
}

export function pagePath(page: SitePage): string {
  return page.slug === "home" ? "/" : `/${page.slug}`;
}

export function sitePreviewPath(site: Site, page?: SitePage): string {
  const suffix = page ? pagePath(page).replace(/^\/$/, "") : "";
  return `/sites/${site.slug}${suffix}`;
}

export function siteBaseUrl(site: Site): string {
  // A draft must never canonicalise to a domain it has not been published on yet.
  const domain = site.status === "published" ? site.domains[0] : undefined;
  return domain ? `https://${normaliseHost(domain)}` : `${SITE_URL}/sites/${site.slug}`;
}

export function sitePageUrl(site: Site, page: SitePage): string {
  return `${siteBaseUrl(site)}${pagePath(page) === "/" ? "" : pagePath(page)}`;
}

export type MediaItem = {
  src: string;
  name: string;
  group: "images" | "uploads";
};

function humaniseName(file: string): string {
  return file
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

async function readMediaDir(relative: string, group: MediaItem["group"]) {
  const directory = path.join(process.cwd(), "public", relative);
  try {
    const entries = await fs.readdir(directory, { withFileTypes: true });
    return entries
      .filter(
        (entry) =>
          entry.isFile() && /\.(webp|avif|jpe?g|png|gif|svg)$/i.test(entry.name),
      )
      .map((entry) => ({
        src: `/${relative}/${entry.name}`,
        name: humaniseName(entry.name),
        group,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

export async function listMedia(): Promise<MediaItem[]> {
  const [images, uploads] = await Promise.all([
    readMediaDir("images", "images"),
    readMediaDir("uploads", "uploads"),
  ]);
  return [...images, ...uploads];
}

export function emptySiteDatabase(): SitesDatabase {
  return { updated_at: new Date().toISOString(), sites: [] };
}

export function emptyThemeDatabase(): ThemesDatabase {
  return { updated_at: new Date().toISOString(), themes: [] };
}
