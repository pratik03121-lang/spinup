import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

type StatePayload = { siteId: string; provider: string; nonce: string; returnTo: string; exp: number };

function secret() {
  const value = process.env.ADMIN_SESSION_SECRET?.trim() || process.env.TOKEN_ENCRYPTION_KEY?.trim();
  if (!value) throw new Error("OAuth state signing requires ADMIN_SESSION_SECRET or TOKEN_ENCRYPTION_KEY.");
  return value;
}

function sign(raw: string) {
  return createHmac("sha256", secret()).update(raw).digest("base64url");
}

export function createOAuthState(payload: Omit<StatePayload, "nonce" | "exp">, ttlMs = 10 * 60 * 1000): string {
  const full: StatePayload = { ...payload, nonce: randomBytes(12).toString("base64url"), exp: Date.now() + ttlMs };
  const raw = Buffer.from(JSON.stringify(full), "utf8").toString("base64url");
  return `${raw}.${sign(raw)}`;
}

export function verifyOAuthState(token: string, expected: Pick<StatePayload, "provider"> & Partial<Pick<StatePayload, "siteId">>): StatePayload {
  const [raw, sig] = token.split(".");
  if (!raw || !sig) throw new Error("Invalid OAuth state.");
  const expectedSig = sign(raw);
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error("Invalid OAuth state signature.");
  const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as StatePayload;
  if (parsed.provider !== expected.provider) throw new Error("OAuth provider mismatch.");
  if (expected.siteId && parsed.siteId !== expected.siteId) throw new Error("OAuth site mismatch.");
  if (parsed.exp < Date.now()) throw new Error("OAuth state expired.");
  if (!parsed.siteId || !parsed.nonce) throw new Error("Invalid OAuth state payload.");
  return parsed;
}
