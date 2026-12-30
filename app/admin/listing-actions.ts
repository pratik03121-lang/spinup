"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { assertAdmin } from "@/lib/admin/auth";
import { assertAdminSiteAccess } from "@/lib/integrations/site-access";
import { getSite } from "@/lib/sites/store";
import { getListingConnection, saveListingConnection, addListingSyncRun } from "@/lib/listings/store";
import { checkListing } from "@/lib/listings/sync";

function now() { return new Date().toISOString(); }

export async function saveListingConnectionAction(formData: FormData) {
  await assertAdmin();
  const siteId = String(formData.get("siteId") || "");
  await assertAdminSiteAccess(siteId);
  const existing = await getListingConnection(siteId);
  await saveListingConnection({
    siteId, provider: "gbp",
    googleAccountId: String(formData.get("googleAccountId") || "").trim(),
    locationName: String(formData.get("locationName") || "").trim(),
    locationTitle: String(formData.get("locationTitle") || "").trim(),
    status: String(formData.get("locationName") || "").trim() ? "connected" : "disconnected",
    lastSyncAt: existing?.lastSyncAt ?? null,
    lastError: null,
    createdAt: existing?.createdAt ?? now(),
    updatedAt: now(),
  });
  revalidatePath(`/admin/sites/${siteId}/listings`);
  redirect(`/admin/sites/${siteId}/listings?saved=1`);
}

export async function checkListingAction(formData: FormData) {
  await assertAdmin();
  const siteId = String(formData.get("siteId") || "");
  const site = await assertAdminSiteAccess(siteId);
  await checkListing(site, "admin");
  revalidatePath(`/admin/sites/${siteId}/listings`);
  redirect(`/admin/sites/${siteId}/listings?checked=1`);
}

export async function disconnectListingAction(formData: FormData) {
  await assertAdmin();
  const siteId = String(formData.get("siteId") || "");
  await assertAdminSiteAccess(siteId);
  const existing = await getListingConnection(siteId);
  if (existing) await saveListingConnection({ ...existing, status: "disconnected", lastError: null, updatedAt: now() });
  await addListingSyncRun({ id: randomUUID(), siteId, direction: "check", actor: "admin", startedAt: now(), finishedAt: now(), result: "ok", changes: ["disconnected"], error: null });
  revalidatePath(`/admin/sites/${siteId}/listings`);
  redirect(`/admin/sites/${siteId}/listings?disconnected=1`);
}

export async function pushListingAction(formData: FormData) {
  await assertAdmin();
  const siteId = String(formData.get("siteId") || "");
  await assertAdminSiteAccess(siteId);
  await addListingSyncRun({ id: randomUUID(), siteId, direction: "push", actor: "admin", startedAt: now(), finishedAt: now(), result: "error", changes: [], error: "GBP API push requires approved Google Business Profile API access. No remote changes were made." });
  revalidatePath(`/admin/sites/${siteId}/listings`);
  redirect(`/admin/sites/${siteId}/listings?error=${encodeURIComponent("GBP API push requires approved Google Business Profile API access. No remote changes were made.")}`);
}
export async function pullListingAction(formData: FormData) {
  await assertAdmin();
  const siteId = String(formData.get("siteId") || "");
  await assertAdminSiteAccess(siteId);
  await addListingSyncRun({ id: randomUUID(), siteId, direction: "pull", actor: "admin", startedAt: now(), finishedAt: now(), result: "error", changes: [], error: "GBP API pull requires approved Google Business Profile API access. No local changes were made." });
  revalidatePath(`/admin/sites/${siteId}/listings`);
  redirect(`/admin/sites/${siteId}/listings?error=${encodeURIComponent("GBP API pull requires approved Google Business Profile API access. No local changes were made.")}`);
}
