import { z } from "zod";

export const notificationSchema = z.object({
  id: z.string().min(1).max(120),
  audienceType: z.enum(["admin", "client", "employee"]),
  audienceId: z.string().max(120).nullable(),
  siteId: z.string().max(120).nullable(),
  type: z.string().min(1).max(120),
  stage: z.string().min(1).max(120),
  title: z.string().min(1).max(200),
  body: z.string().min(1).max(500),
  severity: z.enum(["info", "success", "warning", "error"]),
  entityType: z.enum(["site", "lead", "support_ticket", "addon_request", "chat", "booking", "deployment", "domain", "crm", "export", "seo"]),
  entityId: z.string().min(1).max(120),
  href: z.string().min(1).max(500),
  dedupeKey: z.string().max(300).optional(),
  readAt: z.string().nullable(),
  createdAt: z.string().min(1),
  actorType: z.enum(["system", "admin", "client", "employee"]),
  actorId: z.string().max(120).nullable(),
});

export const notificationDatabaseSchema = z.object({
  updated_at: z.string().min(1),
  notifications: z.array(notificationSchema),
});

export type NotificationDatabase = z.infer<typeof notificationDatabaseSchema>;
