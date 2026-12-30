"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/admin/auth";
import { assertAdminSiteAccess } from "@/lib/integrations/site-access";
import { createOAuthState } from "@/lib/integrations/oauth-state";
import { googleOAuthConfig, googleAuthUrl } from "@/lib/integrations/google";
import { getAnalyticsConnection, saveAnalyticsConnection, deleteOAuthToken, getOAuthToken } from "@/lib/analytics/store";
import { syncAnalytics } from "@/lib/analytics/sync";

function now() { return new Date().toISOString(); }

export async function saveAnalyticsConfigAction(formData: FormData) {
  await assertAdmin();
  const siteId = String(formData.get("siteId") || "");
  await assertAdminSiteAccess(siteId);
  const existing = await getAnalyticsConnection(siteId);
  await saveAnalyticsConnection({
    siteId,
    ga4PropertyId: String(formData.get("ga4PropertyId") || "").trim(),
    gscSiteUrl: String(formData.get("gscSiteUrl") || "").trim(),
    enabledEvents: existing?.enabledEvents ?? ["generate_lead","click_phone","click_directions","click_cta_primary","click_cta_secondary","click_catalog"],
    status: existing?.status ?? "not_connected",
    lastSyncAt: existing?.lastSyncAt ?? null,
    lastError: existing?.lastError ?? null,
    createdAt: existing?.createdAt ?? now(),
    updatedAt: now(),
  });
  revalidatePath(`/admin/sites/${siteId}/analytics`);
  redirect(`/admin/sites/${siteId}/analytics?saved=1`);
}

export async function connectGoogleAnalyticsAction(formData: FormData) {
  await assertAdmin();
  const siteId = String(formData.get("siteId") || "");
  await assertAdminSiteAccess(siteId);
  const cfg = googleOAuthConfig();
  if (!cfg) redirect(`/admin/sites/${siteId}/analytics?error=${encodeURIComponent("Google OAuth is not configured. Set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET.")}`);
  const appUrl = process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";
  const state = createOAuthState({ siteId, provider: "google-analytics", returnTo: `/admin/sites/${siteId}/analytics` });
  const url = googleAuthUrl({
    clientId: cfg.clientId,
    redirectUri: `${appUrl.replace(/\/$/, "")}/api/auth/google/callback`,
    state,
    scope: ["openid","email","https://www.googleapis.com/auth/analytics.readonly","https://www.googleapis.com/auth/webmasters.readonly"],
    prompt: "consent",
  });
  redirect(url);
}

export async function disconnectGoogleAnalyticsAction(formData: FormData) {
  await assertAdmin();
  const siteId = String(formData.get("siteId") || "");
  await assertAdminSiteAccess(siteId);
  await deleteOAuthToken(siteId, "google");
  const existing = await getAnalyticsConnection(siteId);
  if (existing) await saveAnalyticsConnection({ ...existing, status: "not_connected", lastError: null, updatedAt: now() });
  revalidatePath(`/admin/sites/${siteId}/analytics`);
  redirect(`/admin/sites/${siteId}/analytics?disconnected=1`);
}

export async function syncAnalyticsNowAction(formData: FormData) {
  await assertAdmin();
  const siteId = String(formData.get("siteId") || "");
  await assertAdminSiteAccess(siteId);
  try {
    await syncAnalytics(siteId, { days: 30, actor: "admin-manual" });
    revalidatePath(`/admin/sites/${siteId}/analytics`);
    redirect(`/admin/sites/${siteId}/analytics?synced=1`);
  } catch (error) {
    const existing = await getAnalyticsConnection(siteId);
    if (existing) await saveAnalyticsConnection({ ...existing, status: "error", lastError: error instanceof Error ? error.message : "Sync failed", updatedAt: now() });
    redirect(`/admin/sites/${siteId}/analytics?error=${encodeURIComponent(error instanceof Error ? error.message : "Sync failed")}`);
  }
}

export async function getAnalyticsAuthState(siteId: string) {
  await assertAdmin();
  return await getOAuthToken(siteId, "google");
}
