"use server";

import { resolveTxt } from "node:dns/promises";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdmin } from "@/lib/admin/auth";
import { planFor } from "@/lib/sites/plans";
import { recordAudit } from "@/lib/sites/audit-log";
import { emitEvent } from "@/lib/notifications/emit";
import { generateVerificationToken, domainKey, metaFor, type DomainMeta } from "@/lib/sites/domains";
import { getSite, normaliseHost, readSites, updateSite } from "@/lib/sites/store";

function field(data: FormData, name: string): string {
  return String(data.get(name) ?? "").trim();
}

function backTo(siteId: string, error?: string): string {
  return `/admin/sites/${siteId}?tab=settings${error ? `&domainError=${encodeURIComponent(error)}` : ""}`;
}

function cleanHost(raw: string): string {
  return normaliseHost(raw.replace(/^https?:\/\//i, "").split(/[/?#]/)[0]);
}

const HOST_PATTERN = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;

export async function addDomainAction(data: FormData): Promise<void> {
  await assertAdmin();
  const siteId = field(data, "siteId");
  const site = await getSite(siteId);
  if (!site) redirect("/admin/sites");
  const host = cleanHost(field(data, "domain"));
  if (!HOST_PATTERN.test(host)) redirect(backTo(siteId, `"${field(data, "domain")}" is not a valid hostname. Enter a bare host such as venue.com.`));
  if (!planFor(site).customDomains) redirect(backTo(siteId, `${planFor(site).name} does not include custom domains. Upgrade the plan to map a domain.`));
  const key = domainKey(host);
  const all = await readSites();
  const clash = all.find((other) => other.id !== site.id && other.domains.some((d) => domainKey(d) === key));
  if (clash) redirect(backTo(siteId, `"${host}" is already mapped to ${clash.business.name}.`));
  if (site.domains.some((d) => domainKey(d) === key)) redirect(backTo(siteId, `"${host}" is already mapped to this site.`));

  const meta: DomainMeta = { status: "pending", token: generateVerificationToken() };
  await updateSite(siteId, (current) => ({
    ...current,
    domains: [...current.domains, host],
    domainMeta: { ...(current.domainMeta ?? {}), [key]: meta },
  }));
  await recordAudit({ actorType: "admin", actorId: "master-admin", action: "domain.added", entityType: "site", entityId: siteId, summary: `Added domain ${host} (pending verification)` });
  await emitEvent({
    type: "domain.added",
    stage: "pending",
    siteId,
    entityType: "domain",
    entityId: host,
    title: "Domain added",
    body: `${host} was added to ${site.business.name}.`,
    severity: "info",
    actorType: "admin",
    actorId: "master-admin",
    hrefs: { admin: `/admin/sites/${siteId}?tab=settings`, client: "/client/settings" },
    includeClient: true,
  });
  revalidatePath(`/admin/sites/${siteId}`);
  redirect(backTo(siteId));
}

export async function verifyDomainAction(data: FormData): Promise<void> {
  await assertAdmin();
  const siteId = field(data, "siteId");
  const host = cleanHost(field(data, "domain"));
  const site = await getSite(siteId);
  if (!site) redirect("/admin/sites");
  const key = domainKey(host);
  const existing = metaFor(site.domainMeta, host);
  const token = existing?.token || generateVerificationToken();
  const now = new Date().toISOString();
  let meta: DomainMeta;

  if (host.endsWith(".localhost")) {
    meta = { status: "pending", token, lastCheckedAt: now, error: "Localhost domains cannot be DNS-verified. They route locally while the site is published; map the real domain before launch." };
  } else {
    let txtValues: string[] = [];
    try {
      txtValues = (await resolveTxt(`_spinup-challenge.${host}`)).flat().map((v: string) => v.trim());
    } catch { txtValues = []; }
    meta = txtValues.includes(token)
      ? { status: "verified", token, lastCheckedAt: now }
      : { status: "pending", token, lastCheckedAt: now, error: "Verification TXT record not found yet. Publish the record below and wait for DNS propagation, then check again." };
  }

  await updateSite(siteId, (current) => ({
    ...current,
    domainMeta: { ...(current.domainMeta ?? {}), [key]: meta },
  }));
  await recordAudit({
    actorType: "admin", actorId: "master-admin",
    action: meta.status === "verified" ? "domain.verified" : "domain.verify_checked",
    entityType: "site", entityId: siteId,
    summary: `Domain ${host} verification: ${meta.status}`,
  });
  await emitEvent({
    type: meta.status === "verified" ? "domain.verified" : "domain.verification_pending",
    stage: meta.status,
    siteId,
    entityType: "domain",
    entityId: host,
    title: meta.status === "verified" ? "Domain verified" : "Domain verification pending",
    body: `${host} verification ${meta.status === "verified" ? "succeeded" : "is still pending"}.`,
    severity: meta.status === "verified" ? "success" : "warning",
    actorType: "admin",
    actorId: "master-admin",
    hrefs: { admin: `/admin/sites/${siteId}?tab=settings`, client: "/client/settings" },
    includeClient: true,
  });
  revalidatePath(`/admin/sites/${siteId}`);
  redirect(backTo(siteId));
}

export async function removeDomainAction(data: FormData): Promise<void> {
  await assertAdmin();
  const siteId = field(data, "siteId");
  const host = cleanHost(field(data, "domain"));
  const key = domainKey(host);
  await updateSite(siteId, (current) => {
    const domainMeta = { ...(current.domainMeta ?? {}) };
    delete domainMeta[key];
    return { ...current, domains: current.domains.filter((d) => domainKey(d) !== key), domainMeta };
  });
  await recordAudit({ actorType: "admin", actorId: "master-admin", action: "domain.removed", entityType: "site", entityId: siteId, summary: `Removed domain ${host}` });
  await emitEvent({
    type: "domain.removed",
    stage: "removed",
    siteId,
    entityType: "domain",
    entityId: host,
    title: "Domain removed",
    body: `${host} was removed from the site.`,
    severity: "warning",
    actorType: "admin",
    actorId: "master-admin",
    hrefs: { admin: `/admin/sites/${siteId}?tab=settings`, client: "/client/settings" },
    includeClient: true,
  });
  revalidatePath(`/admin/sites/${siteId}`);
  redirect(backTo(siteId));
}

export async function setCanonicalDomainAction(data: FormData): Promise<void> {
  await assertAdmin();
  const siteId = field(data, "siteId");
  const host = cleanHost(field(data, "domain"));
  const key = domainKey(host);
  await updateSite(siteId, (current) => ({
    ...current,
    domains: [...current.domains.filter((d) => domainKey(d) === key), ...current.domains.filter((d) => domainKey(d) !== key)],
  }));
  await recordAudit({ actorType: "admin", actorId: "master-admin", action: "domain.canonical_set", entityType: "site", entityId: siteId, summary: `Canonical domain set to ${host}` });
  revalidatePath(`/admin/sites/${siteId}`);
  redirect(backTo(siteId));
}
