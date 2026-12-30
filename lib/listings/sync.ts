import "server-only";
import { randomUUID } from "node:crypto";
import type { Site } from "@/lib/sites/types";
import { getListingConnection, saveListingConnection, saveListingFieldStates, addListingSyncRun, listListingFieldStates } from "./store";

function now() { return new Date().toISOString(); }

export function localListingFields(site: Site) {
  const b = site.business;
  return {
    name: b.name,
    phone: b.contact.phoneDisplay || b.contact.phone,
    website: b.contact.websiteUrl,
    address: [b.address.street, b.address.neighbourhood, b.address.city, b.address.region, b.address.postalCode, b.address.country].filter(Boolean).join(", "),
    hours: b.hours.days.map((d) => `${d.day}:${d.closed ? "closed" : d.periods.map((p)=>`${p.opens}-${p.closes}`).join(",")}`).join("|"),
    specialHours: (b.hours.specialHours || []).map((d:any)=>`${d.date}:${d.closed?"closed":(d.periods||[]).map((p:any)=>`${p.opens}-${p.closes}`).join(",")}`).join("|"),
    category: b.category,
    description: b.shortDescription,
  } as Record<string,string>;
}

export async function checkListing(site: Site, actor = "admin") {
  const startedAt = now();
  const conn = await getListingConnection(site.id);
  const local = localListingFields(site);
  const existing = await listListingFieldStates(site.id);
  const states = Object.entries(local).map(([field, localValue]) => {
    const prev = existing.find((s) => s.field === field);
    const remoteValue = prev?.remoteValue ?? "";
    const status = !conn || conn.status === "disconnected" ? "local_newer" : remoteValue ? (remoteValue === localValue ? "in_sync" : "conflict") : "local_newer";
    return { siteId: site.id, field: field as any, localValue, remoteValue, status: status as any, lastCheckedAt: now() };
  });
  await saveListingFieldStates(site.id, states);
  await addListingSyncRun({ id: randomUUID(), siteId: site.id, direction: "check", actor, startedAt, finishedAt: now(), result: "ok", changes: states.filter((s)=>s.status!=="in_sync").map((s)=>`${s.field}:${s.status}`), error: null });
  if (conn) await saveListingConnection({ ...conn, lastSyncAt: now(), lastError: null, status: conn.status === "disconnected" ? conn.status : "connected", updatedAt: now() });
  return states;
}
