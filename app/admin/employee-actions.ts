"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/admin/auth";
import { hashPassword } from "@/lib/auth/password";
import { employeeSessionConfigured } from "@/lib/employee/auth";
import { createEmployeeAccount, getEmployeeAccount, updateEmployeeAccount } from "@/lib/employee/store";
import type { EmployeeAccount } from "@/lib/employee/types";
import type { ActionState } from "./actions";

function validEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function createEmployeeAction(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  await assertAdmin();
  if (!employeeSessionConfigured()) {
    return { ok: false, message: "Set EMPLOYEE_SESSION_SECRET before creating employee accounts." };
  }
  const email = String(data.get("email") ?? "").trim().toLowerCase();
  const password = String(data.get("password") ?? "");
  if (!validEmail(email)) return { ok: false, message: "Enter a valid employee email address." };
  if (password.length < 12 || password.length > 128) {
    return { ok: false, message: "Employee passwords must be between 12 and 128 characters." };
  }

  try {
    const now = new Date().toISOString();
    const employee: EmployeeAccount = {
      id: `employee_${randomUUID()}`,
      email,
      passwordHash: await hashPassword(password),
      isActive: true,
      sessionVersion: randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    await createEmployeeAccount(employee);
    revalidatePath("/admin/employees");
    return { ok: true, message: `Employee account created for ${email}. Share the password privately.` };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Employee account could not be created." };
  }
}

export async function toggleEmployeeAction(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  await assertAdmin();
  try {
    const id = String(data.get("employeeId") ?? "");
    const intent = String(data.get("intent") ?? "");
    const employee = await getEmployeeAccount(id);
    if (!employee) return { ok: false, message: "Employee account not found." };
    const expectedIntent = employee.isActive ? "disable" : "enable";
    if (intent !== expectedIntent) {
      return { ok: false, message: "Employee access changed. Reload and try again." };
    }
    if (intent === "enable" && !employeeSessionConfigured()) {
      return { ok: false, message: "Set EMPLOYEE_SESSION_SECRET before enabling employee accounts." };
    }

    await updateEmployeeAccount(id, (current) => {
      if (current.isActive !== employee.isActive || current.sessionVersion !== employee.sessionVersion) {
        throw new Error("Employee access changed. Reload and try again.");
      }
      return {
        ...current,
        isActive: intent === "enable",
        sessionVersion: randomUUID(),
      };
    });
    revalidatePath("/admin/employees");
    return { ok: true, message: `Employee access ${intent === "enable" ? "enabled" : "disabled"}.` };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Employee access could not be changed." };
  }
}

export async function resetEmployeePasswordAction(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  await assertAdmin();
  const id = String(data.get("employeeId") ?? "");
  const password = String(data.get("password") ?? "");
  if (password.length < 12 || password.length > 128) {
    return { ok: false, message: "New passwords must be between 12 and 128 characters." };
  }

  try {
    const employee = await getEmployeeAccount(id);
    if (!employee) return { ok: false, message: "Employee account not found." };
    const passwordHash = await hashPassword(password);
    await updateEmployeeAccount(id, (current) => ({
      ...current,
      passwordHash,
      sessionVersion: randomUUID(),
      resetTokenHash: null,
      resetExpiresAt: null,
    }));
    revalidatePath("/admin/employees");
    return { ok: true, message: `Password updated for ${employee.email}. Existing sessions have been signed out.` };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Password could not be reset." };
  }
}
