"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdmin } from "@/lib/admin/auth";
import { recordAudit } from "@/lib/sites/audit-log";
import { gscConfigured, listGscProperties } from "@/lib/rank/gsc";
import { deriveGscProperty, readRankData, syncSiteRankings, updateRankData } from "@/lib/sites/rank-history";
import { getSite, updateSite } from "@/lib/sites/store";

function field(data: FormData, name: string): string {
  return String(data.get(name) ?? "").trim();
}

function back(siteId: string, key?: string, message?: string): string {
  return `/admin/sites/${siteId}?tab=report${key && message ? `&${key}=${encodeURIComponent(message)}` : ""}`;
}

export async function addKeywordAction(data: FormData): Promise<void> {
  await assertAdmin();
  const siteId = field(data, "siteId");
  const keyword = field(data, "keyword");
  const pageUrl = field(data, "pageUrl");
  if (!keyword) redirect(back(siteId, "rankError", "Enter a keyword to track."));
  if (pageUrl && !/^https?:\/\//i.test(pageUrl)) redirect(back(siteId, "rankError", "Page URL must start with http:// or https:// (or leave it blank)."));
  let added = false;
  await updateRankData(siteId, (rank) => {
    if (rank.keywords.some((k) => k.keyword.toLowerCase() === keyword.toLowerCase())) return rank;
    added = true;
    return { ...rank, keywords: [...rank.keywords, { id: randomUUID(), keyword, pageUrl: pageUrl || undefined, source: "manual" as const, createdAt: new Date().toISOString() }] };
  });
  await recordAudit({ actorType: "admin", actorId: "master-admin", action: "keyword.added", entityType: "site", entityId: siteId, summary: `Tracking keyword "${keyword.slice(0, 80)}"` });
  revalidatePath(`/admin/sites/${siteId}`);
  redirect(back(siteId, "rankOk", added ? `Tracking keyword "${keyword.slice(0, 80)}".` : `Keyword "${keyword.slice(0, 80)}" is already tracked.`));
}

export async function deleteKeywordAction(data: FormData): Promise<void> {
  await assertAdmin();
  const siteId = field(data, "siteId");
  const keywordId = field(data, "keywordId");
  await updateRankData(siteId, (rank) => ({
    keywords: rank.keywords.filter((k) => k.id !== keywordId),
    snapshots: rank.snapshots.map((s) => (s.keywordId === keywordId ? { ...s, keywordId: null } : s)),
  }));
  await recordAudit({ actorType: "admin", actorId: "master-admin", action: "keyword.deleted", entityType: "site", entityId: siteId, summary: `Stopped tracking keyword ${keywordId}` });
  revalidatePath(`/admin/sites/${siteId}`);
  redirect(back(siteId, "rankOk", `Stopped tracking keyword ${keywordId}.`));
}

export async function saveGscPropertyAction(data: FormData): Promise<void> {
  await assertAdmin();
  const siteId = field(data, "siteId");
  const property = field(data, "gscProperty");
  if (property && !/^(sc-domain:[^\s]+|https?:\/\/[^\s]+)$/i.test(property)) {
    redirect(back(siteId, "rankError", "Enter a domain property like sc-domain:venue.com or a URL-prefix property like https://venue.com/."));
  }
  await updateSite(siteId, (current) => ({ ...current, gscProperty: property || undefined }));
  await recordAudit({ actorType: "admin", actorId: "master-admin", action: "gsc.property_saved", entityType: "site", entityId: siteId, summary: property ? `Search Console property set to ${property}` : "Search Console property cleared" });
  revalidatePath(`/admin/sites/${siteId}`);
  redirect(back(siteId, "rankOk", property ? `Search Console property set to ${property}.` : "Search Console property cleared."));
}

export async function testGscConnectionAction(data: FormData): Promise<void> {
  await assertAdmin();
  const siteId = field(data, "siteId");
  const site = await getSite(siteId);
  if (!site) redirect("/admin/sites");
  if (!gscConfigured()) redirect(back(siteId, "rankError", "Server service account is not configured yet — see docs/RANK-TRACKING.md steps 1–4."));
  try {
    const properties = await listGscProperties();
    const wanted = deriveGscProperty(site);
    const found = wanted ? properties.includes(wanted) : properties.length > 0;
    redirect(back(siteId, found ? "rankOk" : "rankError",
      found
        ? (wanted
          ? `Connected. The service account can read ${wanted}.`
          : `Connected to ${properties.length} readable Search Console propert${properties.length === 1 ? "y" : "ies"}.`)
        : `Connected to Google, but ${wanted ?? "no property"} is not readable yet. Add the service account email as a user on that Search Console property, then test again.`));
  } catch (error) {
    redirect(back(siteId, "rankError", error instanceof Error ? error.message : "Google connection test failed."));
  }
}

export async function syncRankingsAction(data: FormData): Promise<void> {
  await assertAdmin();
  const siteId = field(data, "siteId");
  const site = await getSite(siteId);
  if (!site) redirect("/admin/sites");
  const before = await readRankData(siteId);
  const result = await syncSiteRankings(site);
  if (!result.ok) redirect(back(siteId, "rankError", result.error ?? "Sync failed."));
  await recordAudit({ actorType: "admin", actorId: "master-admin", action: "rankings.synced", entityType: "site", entityId: siteId, summary: `Synced ${result.rows} Search Console rows (${before.snapshots.length} stored before)` });
  revalidatePath(`/admin/sites/${siteId}`);
  redirect(back(siteId, "rankOk", `Synced ${result.rows} rows from ${result.property}. New data appears within 2–3 days in Search Console.`));
}
