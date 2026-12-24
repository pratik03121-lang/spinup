import { createHmac, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hashPassword, verifyPasswordHash } from "@/lib/auth/password";

const COOKIE_NAME = "spinup_admin";
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;
const CREDENTIAL_FILE = path.join(process.cwd(), "data", "admin-auth.json");
const HASH_PREFIX = "scrypt$1";

type StoredCredential = {
  passwordHash: string;
  updatedAt: string;
};

/** undefined = not read yet, null = no override stored. */
let cachedCredential: StoredCredential | null | undefined;

export function adminPassword(): string | null {
  const configured = process.env.ADMIN_PASSWORD?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV !== "production") return "spinup-admin";
  return null;
}

/**
 * Recovery code used by the "Forgot password" flow. Set ADMIN_RECOVERY_CODE in
 * production; development falls back to a documented local value.
 */
export function adminRecoveryCode(): string | null {
  const configured = process.env.ADMIN_RECOVERY_CODE?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV !== "production") return "spinup-recover";
  return null;
}

async function readCredential(): Promise<StoredCredential | null> {
  if (cachedCredential !== undefined) return cachedCredential;
  try {
    const raw = JSON.parse(await fs.readFile(CREDENTIAL_FILE, "utf8")) as Partial<StoredCredential>;
    cachedCredential =
      typeof raw.passwordHash === "string" && raw.passwordHash.startsWith(HASH_PREFIX)
        ? { passwordHash: raw.passwordHash, updatedAt: String(raw.updatedAt ?? "") }
        : null;
  } catch {
    cachedCredential = null;
  }
  return cachedCredential;
}

async function writeCredential(credential: StoredCredential): Promise<void> {
  const temporary = `${CREDENTIAL_FILE}.${process.pid}.${Date.now()}.tmp`;
  await fs.mkdir(path.dirname(CREDENTIAL_FILE), { recursive: true });
  await fs.writeFile(temporary, `${JSON.stringify(credential, null, 2)}\n`, {
    encoding: "utf8",
    mode: 0o600,
  });
  await fs.rename(temporary, CREDENTIAL_FILE);
  cachedCredential = credential;
}

export async function adminAuthEnabled(): Promise<boolean> {
  return Boolean((await readCredential()) || adminPassword());
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    // Compare against the longer value so length differences are not obvious
    // from timing alone. The result is always false.
    const longer = a.length > b.length ? a : b;
    const shorter = a.length > b.length ? b : a;
    let mismatch = 1;
    for (let index = 0; index < longer.length; index += 1) {
      mismatch |= longer.charCodeAt(index) ^ shorter.charCodeAt(index % Math.max(shorter.length, 1));
    }
    return mismatch === 0;
  }
  let mismatch = 0;
  for (let index = 0; index < a.length; index += 1) {
    mismatch |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return mismatch === 0;
}

export async function verifyAdminPassword(password: string): Promise<boolean> {
  const stored = await readCredential();
  if (stored) return verifyPasswordHash(password, stored.passwordHash);
  const expected = adminPassword();
  return expected ? constantTimeEqual(password, expected) : false;
}

export async function changeAdminPassword(
  currentPassword: string,
  password: string,
): Promise<{ ok: boolean; message?: string }> {
  if (password.length < 10) {
    return { ok: false, message: "Use at least 10 characters for the new password." };
  }
  if (password.length > 200) {
    return { ok: false, message: "The new password must be 200 characters or fewer." };
  }
  if (currentPassword === password) {
    return { ok: false, message: "Choose a password different from your current password." };
  }
  if (!(await verifyAdminPassword(currentPassword))) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    return { ok: false, message: "The current password is incorrect." };
  }

  try {
    await writeCredential({
      passwordHash: await hashPassword(password),
      updatedAt: new Date().toISOString(),
    });
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: "The new password could not be saved. Check that data/ is writable on the server.",
    };
  }
}

export async function resetAdminPassword(
  recoveryCode: string,
  password: string,
): Promise<{ ok: boolean; message?: string }> {
  const expected = adminRecoveryCode();
  if (!expected) {
    return {
      ok: false,
      message:
        "Password reset is not enabled. Set ADMIN_RECOVERY_CODE on the server or update ADMIN_PASSWORD in the hosting environment.",
    };
  }
  if (!constantTimeEqual(recoveryCode, expected)) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    return { ok: false, message: "Incorrect recovery code." };
  }
  if (password.length < 10) {
    return { ok: false, message: "Use at least 10 characters for the new password." };
  }
  if (password.length > 200) {
    return { ok: false, message: "The new password must be 200 characters or fewer." };
  }
  try {
    const credential: StoredCredential = {
      passwordHash: await hashPassword(password),
      updatedAt: new Date().toISOString(),
    };
    await writeCredential(credential);
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: "The new password could not be saved. Check that data/ is writable on the server.",
    };
  }
}

function sessionSecret(): string {
  const configured = process.env.ADMIN_SESSION_SECRET?.trim();
  if (configured) return configured;
  if (cachedCredential) return `spinup-session:${cachedCredential.passwordHash}`;
  return `spinup-session:${adminPassword() ?? "disabled"}`;
}

function sign(value: string): string {
  return createHmac("sha256", sessionSecret()).update(value).digest("hex");
}

export function createSessionToken(now = Date.now()): string {
  const expires = String(now + SESSION_TTL_MS);
  return `${expires}.${sign(expires)}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const [expires, signature] = token.split(".");
  if (!expires || !signature) return false;
  const expected = sign(expires);
  const a = Buffer.from(signature, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  return Number(expires) > Date.now();
}

export async function isAdminAuthenticated(): Promise<boolean> {
  if (!(await adminAuthEnabled())) return false;
  const store = await cookies();
  return verifySessionToken(store.get(COOKIE_NAME)?.value);
}

export async function requireAdmin(): Promise<void> {
  if (!(await isAdminAuthenticated())) {
    redirect("/admin/login");
  }
}

export async function assertAdmin(): Promise<void> {
  if (!(await isAdminAuthenticated())) {
    throw new Error("Unauthorized. Sign in again.");
  }
}

export const ADMIN_COOKIE = COOKIE_NAME;
export const ADMIN_SESSION_MAX_AGE = SESSION_TTL_MS / 1000;
