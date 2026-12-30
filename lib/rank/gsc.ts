import "server-only";
import { createSign } from "node:crypto";

/**
 * Google Search Console API client using a service account (free, official).
 * Auth: RS256 JWT exchanged for an access token — implemented with Node's
 * built-in crypto, no Google SDK dependency. Credentials come from env only:
 *   GOOGLE_SERVICE_ACCOUNT_JSON (full key JSON), or
 *   GOOGLE_SERVICE_ACCOUNT_EMAIL + GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY (PEM, \n-escaped)
 * See docs/RANK-TRACKING.md for the one-time free setup.
 */
export type ServiceAccount = { email: string; privateKey: string };

export function getServiceAccount(): ServiceAccount | null {
  const json = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (json) {
    try {
      const parsed = JSON.parse(json) as { client_email?: string; private_key?: string };
      if (parsed.client_email && parsed.private_key) return { email: parsed.client_email, privateKey: parsed.private_key };
    } catch { /* fall through to split env vars */ }
  }
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
  return email && privateKey ? { email, privateKey } : null;
}

export function gscConfigured(): boolean {
  return getServiceAccount() !== null;
}

function base64Url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

export function buildServiceAccountJwt(sa: ServiceAccount, nowSec = Math.floor(Date.now() / 1000)): string {
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64Url(JSON.stringify({
    iss: sa.email,
    scope: "https://www.googleapis.com/auth/webmasters.readonly",
    aud: "https://oauth2.googleapis.com/token",
    iat: nowSec,
    exp: nowSec + 3600,
  }));
  const signingInput = `${header}.${claims}`;
  const signature = createSign("RSA-SHA256").update(signingInput).sign(sa.privateKey);
  return `${signingInput}.${signature.toString("base64url")}`;
}

let cachedToken: { token: string; expiresAt: number } | undefined;

async function accessToken(sa: ServiceAccount): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60000) return cachedToken.token;
  const assertion = buildServiceAccountJwt(sa);
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json().catch(() => null) as { access_token?: string; expires_in?: number; error_description?: string } | null;
  if (!response.ok || !data?.access_token) {
    throw new Error(data?.error_description || "Google token exchange failed. Check the service account key in env.");
  }
  cachedToken = { token: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 };
  return data.access_token;
}

export type GscRow = { keys: string[]; clicks: number; impressions: number; position: number };

async function gscFetch(pathname: string, init?: RequestInit): Promise<unknown> {
  const sa = getServiceAccount();
  if (!sa) throw new Error("Google Search Console is not configured. Set GOOGLE_SERVICE_ACCOUNT_JSON (see docs/RANK-TRACKING.md).");
  const token = await accessToken(sa);
  const response = await fetch(`https://searchconsole.googleapis.com${pathname}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(30000),
  });
  const data = await response.json().catch(() => null) as { error?: { message?: string } } | null;
  if (!response.ok) throw new Error(data?.error?.message || `Search Console API error (${response.status}).`);
  return data;
}

/** Properties the service account can read (the client must have added it as a user). */
export async function listGscProperties(): Promise<string[]> {
  const data = await gscFetch("/v1beta2/sites") as { siteEntry?: { siteUrl?: string }[] };
  return (data.siteEntry ?? []).map((e) => e.siteUrl ?? "").filter(Boolean);
}

export async function querySearchAnalytics(property: string, startDate: string, endDate: string): Promise<GscRow[]> {
  const data = await gscFetch(`/v1beta2/sites/${encodeURIComponent(property)}/searchAnalytics/query`, {
    method: "POST",
    body: JSON.stringify({ startDate, endDate, dimensions: ["query", "page", "date"], rowLimit: 25000 }),
  }) as { rows?: GscRow[] };
  return data.rows ?? [];
}
