import "server-only";
import { googleOAuthConfig, refreshGoogleToken } from "@/lib/integrations/google";
import { decryptSecret, encryptSecret } from "@/lib/integrations/crypto";
import { getOAuthToken, saveOAuthToken } from "./store";

export async function getGoogleAccessToken(siteId: string): Promise<string> {
  const cfg = googleOAuthConfig();
  if (!cfg) throw new Error("Google OAuth is not configured (GOOGLE_OAUTH_CLIENT_ID/SECRET).");
  const token = await getOAuthToken(siteId, "google");
  if (!token) throw new Error("Google account is not connected.");
  const refreshToken = decryptSecret(token.encryptedRefreshToken);
  if (token.encryptedAccessToken && token.expiresAt && new Date(token.expiresAt).getTime() > Date.now() + 60_000) {
    return decryptSecret(token.encryptedAccessToken);
  }
  const refreshed = await refreshGoogleToken({ refreshToken, clientId: cfg.clientId, clientSecret: cfg.clientSecret });
  await saveOAuthToken({ ...token, encryptedAccessToken: encryptSecret(refreshed.access_token), expiresAt: refreshed.expires_in ? new Date(Date.now() + refreshed.expires_in * 1000).toISOString() : token.expiresAt, updatedAt: new Date().toISOString() });
  return refreshed.access_token;
}
