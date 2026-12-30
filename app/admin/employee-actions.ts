"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/admin/auth";
import { hashPassword } from "@/lib/auth/password";
import { employeeSessionConfigured } from "@/lib/employee/auth";
import {
  createEmployeeAccount,
  deleteEmployeeAccount,
  getEmployeeAccount,
  updateEmployeeAccount,
} from "@/lib/employee/store";
import type { EmployeeAccount } from "@/lib/employee/types";
import type { ActionState } from "./actions";
import { recordAudit } from "@/lib/sites/audit-log";

function auditAdmin(action: string, entityType: string, entityId: string, summary: string) {
  return recordAudit({ actorType: "admin", actorId: "master-admin", action, entityType, entityId, summary });
}

function validEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function readPermissions(data: FormData) {
  return {
    canCreateClients: data.has("canCreateClients"),
    canViewInbox: data.has("canViewInbox"),
    canEditSeo: data.has("canEditSeo"),
    canPublish: data.has("canPublish"),
    canManageDomains: data.has("canManageDomains"),
  };
}

function validPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return value.length >= 7 && value.length <= 30 && digits.length >= 7;
}

export async function createEmployeeAction(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  await assertAdmin();
  if (!employeeSessionConfigured()) {
    return { ok: false, message: "Set EMPLOYEE_SESSION_SECRET before creating employee accounts." };
  }
  const firstName = String(data.get("firstName") ?? "").trim();
  const lastName = String(data.get("lastName") ?? "").trim();
  const phone = String(data.get("phone") ?? "").trim();
  const email = String(data.get("email") ?? "").trim().toLowerCase();
  const password = String(data.get("password") ?? "");
  if (firstName.length < 2 || firstName.length > 80) {
    return { ok: false, message: "Enter the employee's first name (2 to 80 characters)." };
  }
  if (lastName.length < 2 || lastName.length > 80) {
    return { ok: false, message: "Enter the employee's last name (2 to 80 characters)." };
  }
  if (!validPhone(phone)) {
    return { ok: false, message: "Enter a valid phone number (at least 7 digits)." };
  }
  if (!validEmail(email)) return { ok: false, message: "Enter a valid employee email address." };
  if (password.length < 12 || password.length > 128) {
    return { ok: false, message: "Employee passwords must be between 12 and 128 characters." };
  }

  try {
    const now = new Date().toISOString();
    const employee: EmployeeAccount = {
      id: `employee_${randomUUID()}`,
      firstName,
      lastName,
      phone,
      email,
      passwordHash: await hashPassword(password),
      isActive: true,
      permissions: readPermissions(data),
      sessionVersion: randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    await createEmployeeAccount(employee);
    await auditAdmin("employee.created", "employee", employee.id, `Created employee account for ${firstName} ${lastName}`);
    revalidatePath("/admin/employees");
    return { ok: true, message: `Employee account created for ${firstName} ${lastName} (${email}). Share the password privately.` };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Employee account could not be created." };
  }
}

export async function updateEmployeeAction(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  await assertAdmin();
  const id = String(data.get("employeeId") ?? "");
  const firstName = String(data.get("firstName") ?? "").trim();
  const lastName = String(data.get("lastName") ?? "").trim();
  const phone = String(data.get("phone") ?? "").trim();
  const email = String(data.get("email") ?? "").trim().toLowerCase();

  if (firstName.length < 2 || firstName.length > 80) {
    return { ok: false, message: "First name must be between 2 and 80 characters." };
  }
  if (lastName.length < 2 || lastName.length > 80) {
    return { ok: false, message: "Last name must be between 2 and 80 characters." };
  }
  if (!validPhone(phone)) {
    return { ok: false, message: "Enter a valid phone number (at least 7 digits)." };
  }
  if (!validEmail(email)) {
    return { ok: false, message: "Enter a valid employee email address." };
  }

  try {
    const existing = await getEmployeeAccount(id);
    if (!existing) return { ok: false, message: "Employee account not found." };
    const emailChanged = existing.email.toLowerCase() !== email;
    await updateEmployeeAccount(id, (current) => ({
      ...current,
      firstName,
      lastName,
      phone,
      email,
      permissions: readPermissions(data),
      sessionVersion: emailChanged ? randomUUID() : current.sessionVersion,
    }));
    await auditAdmin("employee.updated", "employee", id, `Updated employee account for ${firstName} ${lastName}`);
    revalidatePath("/admin/employees");
    return {
      ok: true,
      message: emailChanged
        ? `Updated ${firstName} ${lastName}. Because the email changed, existing sessions were signed out.`
        : `Updated ${firstName} ${lastName}.`,
    };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Employee details could not be updated." };
  }
}

export async function deleteEmployeeAction(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  await assertAdmin();
  const id = String(data.get("employeeId") ?? "");
  try {
    const existing = await getEmployeeAccount(id);
    if (!existing) return { ok: false, message: "Employee account not found." };
    await deleteEmployeeAccount(id);
    await auditAdmin("employee.deleted", "employee", id, `Deleted employee account ${existing.firstName} ${existing.lastName}`);
    revalidatePath("/admin/employees");
    revalidatePath("/admin/clients");
    return { ok: true, message: `Deleted employee account for ${existing.email}.` };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Employee account could not be deleted." };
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
    await auditAdmin("employee.access_toggled", "employee", id, `Employee access ${intent === "enable" ? "enabled" : "disabled"}`);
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
    await auditAdmin("employee.password_reset", "employee", id, "Reset employee password (sessions signed out)");
    revalidatePath("/admin/employees");
    return { ok: true, message: `Password updated for ${employee.email}. Existing sessions have been signed out.` };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Password could not be reset." };
  }
}
