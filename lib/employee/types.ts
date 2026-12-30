export type EmployeeAccount = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  passwordHash: string;
  isActive: boolean;
  permissions?: Partial<import("./permissions").EmployeePermissions>;
  sessionVersion: string;
  resetTokenHash?: string | null;
  resetExpiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type EmployeeAccountsDatabase = {
  updated_at: string;
  employees: EmployeeAccount[];
};

export type EmployeeSession = Pick<EmployeeAccount, "id" | "email">;

export type EmployeeActionState = {
  ok: boolean;
  message?: string;
};
