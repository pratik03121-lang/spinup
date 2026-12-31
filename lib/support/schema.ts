import { z } from "zod";
import {
  SUPPORT_AUTHOR_TYPES,
  SUPPORT_CATEGORIES,
  SUPPORT_PRIORITIES,
  SUPPORT_SOURCES,
  SUPPORT_STATUSES,
} from "./types";

export const supportAttachmentSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().min(1).max(255),
  url: z.string().regex(/^\/uploads\/[a-z0-9-]+\.(webp|avif|jpe?g|png|gif|svg|pdf)$/),
  contentType: z.string().min(1).max(120),
  size: z.number().int().min(0).max(10 * 1024 * 1024),
});

export const supportMessageSchema = z.object({
  id: z.string().min(1).max(120),
  ticketId: z.string().min(1).max(120),
  authorType: z.enum(SUPPORT_AUTHOR_TYPES),
  authorId: z.string().max(120).optional(),
  authorName: z.string().max(200).optional(),
  body: z.string().trim().min(1).max(5000),
  isInternal: z.boolean().default(false),
  attachments: z.array(supportAttachmentSchema).max(5).default([]),
  createdAt: z.string().min(1),
});

export const supportTicketSchema = z.object({
  id: z.string().min(1).max(120),
  siteId: z.string().min(1).max(120),
  siteName: z.string().trim().min(1).max(200),
  clientAccountId: z.string().min(1).max(120),
  clientEmail: z.string().email().max(254),
  subject: z.string().trim().min(3).max(160),
  category: z.enum(SUPPORT_CATEGORIES),
  priority: z.enum(SUPPORT_PRIORITIES),
  status: z.enum(SUPPORT_STATUSES),
  source: z.enum(SUPPORT_SOURCES),
  assignedToEmployeeId: z.string().max(120).nullable().default(null),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  lastReplyAt: z.string().min(1),
  closedAt: z.string().nullable().default(null),
  messages: z.array(supportMessageSchema).max(500).default([]),
});

export const supportDatabaseSchema = z.object({
  updated_at: z.string().min(1),
  tickets: z.array(supportTicketSchema),
});

export type SupportDatabase = z.infer<typeof supportDatabaseSchema>;
