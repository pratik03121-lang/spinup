import { z } from "zod";

export const reviewRequestSchema = z.object({
  id: z.string().min(1),
  siteId: z.string().min(1),
  channel: z.enum(["link","email","sms_manual"]).default("link"),
  recipientName: z.string().max(200).default(""),
  recipientContact: z.string().max(300).default(""),
  profileId: z.string().default(""),
  profileUrl: z.string().url(),
  tokenHash: z.string().min(1),
  status: z.enum(["created","sent","opened","completed","opted_out","failed"]).default("created"),
  createdAt: z.string(),
  sentAt: z.string().nullable().default(null),
  openedAt: z.string().nullable().default(null),
  notes: z.string().max(1000).default(""),
});
export type ReviewRequest = z.infer<typeof reviewRequestSchema>;

export const reviewRecordSchema = z.object({
  id: z.string().min(1),
  siteId: z.string().min(1),
  source: z.enum(["gbp","manual_verified","csv_import"]).default("manual_verified"),
  externalId: z.string().default(""),
  profileUrl: z.string().url().or(z.literal("")).default(""),
  author: z.string().max(200).default(""),
  rating: z.number().int().min(1).max(5),
  body: z.string().max(5000).default(""),
  publishedAt: z.string().default(""),
  fetchedAt: z.string(),
  sentiment: z.enum(["positive","neutral","negative"]),
  status: z.enum(["new","needs_response","responded","escalated","hidden"]).default("new"),
  responseText: z.string().max(5000).default(""),
  respondedAt: z.string().nullable().default(null),
});
export type ReviewRecord = z.infer<typeof reviewRecordSchema>;
