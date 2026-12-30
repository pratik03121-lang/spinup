import type { EmployeeAccount } from "./types";

export type EmployeePermissions = {
  canCreateClients: boolean;
  canViewInbox: boolean;
  canEditSeo: boolean;
  canPublish: boolean;
  canManageDomains: boolean;
};

export type EmployeePermissionKey = keyof EmployeePermissions;

/**
 * Safe defaults preserve today's behavior for existing accounts: employees
 * could already create clients and (with Point 1+7) view their inbox.
 * Publish/SEO/domain powers stay admin-only until explicitly granted.
 */
export const DEFAULT_EMPLOYEE_PERMISSIONS: EmployeePermissions = {
  canCreateClients: true,
  canViewInbox: true,
  canEditSeo: false,
  canPublish: false,
  canManageDomains: false,
};

export const EMPLOYEE_PERMISSION_LABELS: Record<EmployeePermissionKey, string> = {
  canCreateClients: "Create client accounts",
  canViewInbox: "View & update assigned inbox",
  canEditSeo: "Edit SEO (reserved — not yet enforced by routes)",
  canPublish: "Publish sites (reserved — not yet enforced by routes)",
  canManageDomains: "Manage domains (reserved — not yet enforced by routes)",
};

export function employeePermissions(employee: Pick<EmployeeAccount, "permissions">): EmployeePermissions {
  return { ...DEFAULT_EMPLOYEE_PERMISSIONS, ...(employee.permissions ?? {}) };
}

export function hasEmployeePermission(employee: Pick<EmployeeAccount, "permissions">, key: EmployeePermissionKey): boolean {
  return employeePermissions(employee)[key];
}

export function assertEmployeePermission(employee: Pick<EmployeeAccount, "permissions">, key: EmployeePermissionKey): void {
  if (!hasEmployeePermission(employee, key)) {
    throw new Error(`This employee account does not have permission to ${key.replace(/^can/, "").replace(/([A-Z])/g, " $1").toLowerCase()}. Ask the administrator.`);
  }
}
