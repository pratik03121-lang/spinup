import { NextResponse } from "next/server";
import { exchangeGoogleCode, googleOAuthConfig } from "@/lib/integrations/google";
import { verifyOAuthState } from "@/lib/integrations/oauth-state";
import { encryptSecret } from "@/lib/integrations/crypto";
import { getAnalyticsConnection, saveAnalyticsConnection, saveOAuthToken } from "@/lib/analytics/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");
  if (error) return NextResponse.redirect(new URL(`/admin/sites?error=${encodeURIComponent(error)}`, url));
  if (!code || !state) return NextResponse.redirect(new URL(`/admin/sites?error=${encodeURIComponent("Missing OAuth response.")}`, url));
  try {
    const parsed = verifyOAuthState(state, { provider: "google-analytics" });
    const cfg = googleOAuthConfig();
    if (!cfg) throw new Error("Google OAuth is not configured.");
    const appUrl = process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim() || url.origin;
    const token = await exchangeGoogleCode({ code, clientId: cfg.clientId, clientSecret: cfg.clientSecret, redirectUri: `${appUrl.replace(/\/$/, "")}/api/auth/google/callback` });
    if (!token.refresh_token) throw new Error("Google did not return a refresh token. Remove app access in Google Account and connect again.");
    const now = new Date().toISOString();
    await saveOAuthToken({
      siteId: parsed.siteId,
      provider: "google",
      encryptedRefreshToken: encryptSecret(token.refresh_token),
      encryptedAccessToken: token.access_token ? encryptSecret(token.access_token) : undefined,
      scope: token.scope || "",
      expiresAt: token.expires_in ? new Date(Date.now() + token.expires_in * 1000).toISOString() : null,
      createdAt: now,
      updatedAt: now,
    });
    const existing = await getAnalyticsConnection(parsed.siteId);
    await saveAnalyticsConnection({
      siteId: parsed.siteId,
      ga4PropertyId: existing?.ga4PropertyId ?? "",
      gscSiteUrl: existing?.gscSiteUrl ?? "",
      enabledEvents: existing?.enabledEvents ?? ["generate_lead","click_phone","click_directions","click_cta_primary","click_cta_secondary","click_catalog"],
      status: "connected",
      lastSyncAt: existing?.lastSyncAt ?? null,
      lastError: null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    return NextResponse.redirect(new URL(`${parsed.returnTo}?connected=1`, url));
  } catch (e) {
    return NextResponse.redirect(new URL(`/admin/sites?error=${encodeURIComponent(e instanceof Error ? e.message : "OAuth failed")}`, url));
  }
}
