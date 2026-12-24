"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hashPassword, verifyPasswordHash } from "@/lib/auth/password";
import {
  createEmployeeSessionToken,
  EMPLOYEE_COOKIE,
  EMPLOYEE_SESSION_MAX_AGE,
  employeeSessionConfigured,
} from "@/lib/employee/auth";
import { findEmployeeAccountByEmail } from "@/lib/employee/store";
import type { EmployeeActionState } from "@/lib/employee/types";

let dummyPasswordHash: Promise<string> | undefined;

export async function loginEmployeeAction(
  _previous: EmployeeActionState,
  data: FormData,
): Promise<EmployeeActionState> {
  if (!employeeSessionConfigured()) {
    return {
      ok: false,
      message: "Employee sign-in is unavailable. Configure EMPLOYEE_SESSION_SECRET on the server.",
    };
  }
  const email = String(data.get("email") ?? "").trim().toLowerCase();
  const password = String(data.get("password") ?? "");
  const account = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? await findEmployeeAccountByEmail(email)
    : undefined;
  const storedHash = account?.passwordHash ??
    await (dummyPasswordHash ??= hashPassword(randomBytes(32).toString("hex")));
  const passwordMatches = await verifyPasswordHash(password, storedHash);
  if (!account || !account.isActive || !passwordMatches) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    return { ok: false, message: "Email or password is incorrect, or this account is inactive." };
  }

  (await cookies()).set(EMPLOYEE_COOKIE, createEmployeeSessionToken(account), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/employee",
    maxAge: EMPLOYEE_SESSION_MAX_AGE / 1000,
  });
  redirect("/employee");
}

export async function logoutEmployeeAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(EMPLOYEE_COOKIE);
  redirect("/employee/login");
}
