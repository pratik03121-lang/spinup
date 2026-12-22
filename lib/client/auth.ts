import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminPassword } from "@/lib/admin/auth";
import { getClientAccount } from "./store";
import type { ClientAccount, ClientSession } from "./types";

export const CLIENT_COOKIE = "spinup_client";
export const CLIENT_SESSION_MAX_AGE = 1000 * 60 * 60 * 12;

export function clientSessionConfigured(): boolean {
  return Boolean(
    process.env.CLIENT_SESSION_SECRET?.trim() ||
      (process.env.NODE_ENV !== "production" && adminPassword()),
  );
}

function sessionSecret(): string | null {
  const configured = process.env.CLIENT_SESSION_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV !== "production") {
    return `spinup-client-session:${adminPassword() ?? "development"}`;
  }
  return null;
}

function sign(value: string): string {
  const secret = sessionSecret();
  if (!secret) throw new Error("Client login is disabled until CLIENT_SESSION_SECRET is configured.");
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function createClientSessionToken(account: ClientAccount, now = Date.now()): string {
  const expires = String(now + CLIENT_SESSION_MAX_AGE);
  const payload = `${account.id}.${expires}.${account.sessionVersion}`;
  return `${payload}.${sign(payload)}`;
}

function decodeSessionToken(token: string | undefined) {
  const secret = sessionSecret();
  if (!token || !secret) return null;
  const [id, expires, sessionVersion, signature, extra] = token.split(".");
  if (!id || !expires || !sessionVersion || !signature || extra !== undefined) return null;
  if (!/^client_[\da-f-]{36}$/i.test(id) || !/^\d+$/.test(expires)) return null;
  const payload = `${id}.${expires}.${sessionVersion}`;
  const expected = createHmac("sha256", secret).update(payload).digest();
  let actual: Buffer;
  try {
    actual = Buffer.from(signature, "hex");
  } catch {
    return null;
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  if (Number(expires) <= Date.now()) return null;
  return { id, sessionVersion };
}

export async function getClientSession(): Promise<ClientSession | null> {
  const token = (await cookies()).get(CLIENT_COOKIE)?.value;
  const decoded = decodeSessionToken(token);
  if (!decoded) return null;
  const account = await getClientAccount(decoded.id);
  if (!account || !account.isActive || account.sessionVersion !== decoded.sessionVersion) return null;
  return {
    id: account.id,
    email: account.email,
    siteId: account.siteId,
    welcomeCompletedAt: account.welcomeCompletedAt,
  };
}

export async function isClientAuthenticated(): Promise<boolean> {
  return Boolean(await getClientSession());
}

export async function requireClient(): Promise<ClientSession> {
  const session = await getClientSession();
  if (!session) redirect("/client/login");
  return session;
}
