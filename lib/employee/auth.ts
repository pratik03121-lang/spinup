import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminPassword } from "@/lib/admin/auth";
import { getEmployeeAccount } from "./store";
import type { EmployeeAccount, EmployeeSession } from "./types";

export const EMPLOYEE_COOKIE = "spinup_employee";
export const EMPLOYEE_SESSION_MAX_AGE = 1000 * 60 * 60 * 12;

export function employeeSessionConfigured(): boolean {
  return Boolean(
    process.env.EMPLOYEE_SESSION_SECRET?.trim() ||
      (process.env.NODE_ENV !== "production" && adminPassword()),
  );
}

function sessionSecret(): string | null {
  const configured = process.env.EMPLOYEE_SESSION_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV !== "production") {
    return `spinup-employee-session:${adminPassword() ?? "development"}`;
  }
  return null;
}

function sign(value: string): string {
  const secret = sessionSecret();
  if (!secret) throw new Error("Employee login is disabled until EMPLOYEE_SESSION_SECRET is configured.");
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function createEmployeeSessionToken(employee: EmployeeAccount, now = Date.now()): string {
  const expires = String(now + EMPLOYEE_SESSION_MAX_AGE);
  const payload = `${employee.id}.${expires}.${employee.sessionVersion}`;
  return `${payload}.${sign(payload)}`;
}

function decodeSessionToken(token: string | undefined) {
  const secret = sessionSecret();
  if (!token || !secret) return null;
  const [id, expires, sessionVersion, signature, extra] = token.split(".");
  if (!id || !expires || !sessionVersion || !signature || extra !== undefined) return null;
  if (!/^employee_[\da-f-]{36}$/i.test(id) || !/^\d+$/.test(expires)) return null;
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

export async function getEmployeeSession(): Promise<EmployeeSession | null> {
  const token = (await cookies()).get(EMPLOYEE_COOKIE)?.value;
  const decoded = decodeSessionToken(token);
  if (!decoded) return null;
  const employee = await getEmployeeAccount(decoded.id);
  if (!employee || !employee.isActive || employee.sessionVersion !== decoded.sessionVersion) return null;
  return { id: employee.id, email: employee.email };
}

export async function isEmployeeAuthenticated(): Promise<boolean> {
  return Boolean(await getEmployeeSession());
}

export async function requireEmployee(): Promise<EmployeeSession> {
  const session = await getEmployeeSession();
  if (!session) redirect("/employee/login");
  return session;
}

export async function assertEmployee(): Promise<void> {
  if (!(await isEmployeeAuthenticated())) {
    throw new Error("Unauthorized. Sign in again.");
  }
}
