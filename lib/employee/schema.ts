import { z } from "zod";

const isoTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

export const employeeAccountSchema = z.object({
  id: z.string().regex(/^employee_[\da-f-]{36}$/i),
  firstName: z.string().trim().max(80).default(""),
  lastName: z.string().trim().max(80).default(""),
  phone: z.string().trim().max(30).default(""),
  email: z.string().trim().email().max(254),
  passwordHash: z.string().regex(/^scrypt\$1\$[\da-f]{32}\$[\da-f]{128}$/i),
  isActive: z.boolean(),
  permissions: z.object({
    canCreateClients: z.boolean().optional(),
    canViewInbox: z.boolean().optional(),
    canEditSeo: z.boolean().optional(),
    canPublish: z.boolean().optional(),
    canManageDomains: z.boolean().optional(),
  }).optional(),
  sessionVersion: z.string().uuid(),
  resetTokenHash: z.string().regex(/^[\da-f]{64}$/i).nullable().optional(),
  resetExpiresAt: z.string().regex(isoTimestamp).nullable().optional(),
  createdAt: z.string().regex(isoTimestamp),
  updatedAt: z.string().regex(isoTimestamp),
});

export const employeeAccountsDatabaseSchema = z.object({
  updated_at: z.string().regex(isoTimestamp),
  employees: z.array(employeeAccountSchema),
}).superRefine((database, context) => {
  const emails = new Set<string>();
  const ids = new Set<string>();
  for (const [index, employee] of database.employees.entries()) {
    const email = employee.email.toLowerCase();
    if (emails.has(email)) {
      context.addIssue({
        code: "custom",
        path: ["employees", index, "email"],
        message: "Employee email addresses must be unique.",
      });
    }
    if (ids.has(employee.id)) {
      context.addIssue({
        code: "custom",
        path: ["employees", index, "id"],
        message: "Employee IDs must be unique.",
      });
    }
    emails.add(email);
    ids.add(employee.id);
  }
});
