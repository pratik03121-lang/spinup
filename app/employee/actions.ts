"use server";

import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hashPassword, verifyPasswordHash } from "@/lib/auth/password";
import { isSmtpConfigured, sendEmployeePasswordResetEmail } from "@/lib/client/email";
import {
  createEmployeeSessionToken,
  EMPLOYEE_COOKIE,
  EMPLOYEE_SESSION_MAX_AGE,
  employeeSessionConfigured,
  requireEmployee,
} from "@/lib/employee/auth";
import { findEmployeeAccountByEmail, getEmployeeAccount, readEmployeeAccounts, updateEmployeeAccount } from "@/lib/employee/store";
import type { EmployeeActionState } from "@/lib/employee/types";
import { SITE_URL } from "@/lib/site";

let dummyPasswordHash: Promise<string> | undefined;
const RESET_TTL_MS = 1000 * 60 * 60; // 1 hour

function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function tokenHashesMatch(a: string, b: string): boolean {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === 32 && left.length === right.length && timingSafeEqual(left, right);
}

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

export async function requestEmployeePasswordResetAction(
  _previous: EmployeeActionState,
  data: FormData,
): Promise<EmployeeActionState> {
  if (!isSmtpConfigured()) {
    return {
      ok: false,
      message: "Email delivery is not configured on this server. Contact the Master Admin to reset your password.",
    };
  }

  const email = String(data.get("email") ?? "").trim().toLowerCase();
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "Enter a valid email address." };
  }

  const genericSuccess: EmployeeActionState = {
    ok: true,
    message: "If an active employee account matches that email, a password reset link has been sent. It expires in 1 hour.",
  };

  try {
    const account = await findEmployeeAccountByEmail(email);
    if (!account || !account.isActive) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      return genericSuccess;
    }

    const token = randomBytes(32).toString("base64url");
    const resetTokenHash = hashResetToken(token);
    const resetExpiresAt = new Date(Date.now() + RESET_TTL_MS).toISOString();

    await updateEmployeeAccount(account.id, (current) => ({
      ...current,
      resetTokenHash,
      resetExpiresAt,
    }));

    const resetUrl = `${SITE_URL}/employee/reset?token=${encodeURIComponent(token)}`;
    await sendEmployeePasswordResetEmail({ email: account.email, resetUrl });
    return genericSuccess;
  } catch {
    return {
      ok: false,
      message: "Could not send a password reset email right now. Please try again or contact the Master Admin.",
    };
  }
}

export async function completeEmployeePasswordResetAction(
  _previous: EmployeeActionState,
  data: FormData,
): Promise<EmployeeActionState> {
  const token = String(data.get("token") ?? "").trim();
  const password = String(data.get("password") ?? "");
  const confirm = String(data.get("confirmPassword") ?? "");

  if (!token || token.length < 32 || token.length > 128) {
    return { ok: false, message: "This password reset link is invalid or expired. Request a new link." };
  }
  if (password !== confirm) {
    return { ok: false, message: "The two passwords do not match." };
  }
  if (password.length < 12 || password.length > 128) {
    return { ok: false, message: "Use between 12 and 128 characters for the new password." };
  }

  try {
    const tokenHash = hashResetToken(token);
    const now = Date.now();
    const accounts = await readEmployeeAccounts();
    const match = accounts.find(
      (account) =>
        account.isActive &&
        account.resetTokenHash &&
        account.resetExpiresAt &&
        Date.parse(account.resetExpiresAt) > now &&
        tokenHashesMatch(account.resetTokenHash, tokenHash),
    );

    if (!match) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      return { ok: false, message: "This password reset link is invalid or expired. Request a new link." };
    }

    const passwordHash = await hashPassword(password);
    await updateEmployeeAccount(match.id, (current) => {
      if (
        !current.isActive ||
        !current.resetTokenHash ||
        !current.resetExpiresAt ||
        Date.parse(current.resetExpiresAt) <= Date.now() ||
        !tokenHashesMatch(current.resetTokenHash, tokenHash)
      ) {
        throw new Error("This password reset link is no longer valid. Request a new link.");
      }
      return {
        ...current,
        passwordHash,
        sessionVersion: randomUUID(),
        resetTokenHash: null,
        resetExpiresAt: null,
      };
    });
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not reset your password. Try again.",
    };
  }

  redirect("/employee/login?reset=1");
}

export async function changeEmployeePasswordAction(
  _previous: EmployeeActionState,
  data: FormData,
): Promise<EmployeeActionState> {
  const session = await requireEmployee();
  const currentPassword = String(data.get("currentPassword") ?? "");
  const password = String(data.get("password") ?? "");
  const confirm = String(data.get("confirmPassword") ?? "");

  if (password !== confirm) return { ok: false, message: "The two new passwords do not match." };
  if (password.length < 12) {
    return { ok: false, message: "Use at least 12 characters for the new password." };
  }
  if (password.length > 128) {
    return { ok: false, message: "The new password must be 128 characters or fewer." };
  }
  if (currentPassword === password) {
    return { ok: false, message: "Choose a password different from your current password." };
  }

  try {
    const account = await getEmployeeAccount(session.id);
    if (!account || !account.isActive) {
      return { ok: false, message: "Your account is unavailable. Sign in again." };
    }
    if (!(await verifyPasswordHash(currentPassword, account.passwordHash))) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      return { ok: false, message: "The current password is incorrect." };
    }

    const passwordHash = await hashPassword(password);
    const updated = await updateEmployeeAccount(session.id, (current) => {
      if (!current.isActive || current.passwordHash !== account.passwordHash) {
        throw new Error("The password changed during this request. Sign in again.");
      }
      return {
        ...current,
        passwordHash,
        sessionVersion: randomUUID(),
        resetTokenHash: null,
        resetExpiresAt: null,
      };
    });
    (await cookies()).set(EMPLOYEE_COOKIE, createEmployeeSessionToken(updated), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/employee",
      maxAge: EMPLOYEE_SESSION_MAX_AGE / 1000,
    });
    return { ok: true, message: "Your password has been changed." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "The new password could not be saved.",
    };
  }
}
