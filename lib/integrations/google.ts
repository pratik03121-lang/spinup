import "server-only";

const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";

export function googleAuthUrl(params: { clientId: string; redirectUri: string; scope: string[]; state: string; prompt?: string }) {
  const url = new URL(GOOGLE_AUTH);
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("prompt", params.prompt ?? "consent");
  url.searchParams.set("scope", params.scope.join(" "));
  url.searchParams.set("state", params.state);
  return url.toString();
}

export async function exchangeGoogleCode(params: { code: string; clientId: string; clientSecret: string; redirectUri: string }) {
  const res = await fetch(GOOGLE_TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code: params.code, client_id: params.clientId, client_secret: params.clientSecret, redirect_uri: params.redirectUri, grant_type: "authorization_code" }),
    cache: "no-store",
  });
  const json = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error(`Google OAuth token exchange failed: ${String(json.error_description || json.error || res.status)}`);
  return json as { access_token: string; refresh_token?: string; expires_in?: number; scope?: string; token_type?: string };
}

export async function refreshGoogleToken(params: { refreshToken: string; clientId: string; clientSecret: string }) {
  const res = await fetch(GOOGLE_TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ refresh_token: params.refreshToken, client_id: params.clientId, client_secret: params.clientSecret, grant_type: "refresh_token" }),
    cache: "no-store",
  });
  const json = await res.json() as Record<string, unknown>;
  if (!res.ok) throw new Error(`Google token refresh failed: ${String(json.error_description || json.error || res.status)}`);
  return json as { access_token: string; expires_in?: number; scope?: string; token_type?: string };
}

export function googleOAuthConfig() {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}
