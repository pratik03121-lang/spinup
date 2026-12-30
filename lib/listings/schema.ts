import { z } from "zod";

export const listingFieldSchema = z.enum(["name","phone","website","address","hours","specialHours","category","description"]);
export type ListingField = z.infer<typeof listingFieldSchema>;

export const listingConnectionSchema = z.object({
  siteId: z.string().min(1),
  provider: z.literal("gbp").default("gbp"),
  googleAccountId: z.string().default(""),
  locationName: z.string().default(""),
  locationTitle: z.string().default(""),
  status: z.enum(["disconnected","connected","sync_error","suspended"]).default("disconnected"),
  lastSyncAt: z.string().nullable().default(null),
  lastError: z.string().max(1000).nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ListingConnection = z.infer<typeof listingConnectionSchema>;

export const listingFieldStateSchema = z.object({
  siteId: z.string().min(1),
  field: listingFieldSchema,
  localValue: z.string().default(""),
  remoteValue: z.string().default(""),
  status: z.enum(["in_sync","local_newer","remote_newer","conflict","unsupported"]).default("unsupported"),
  lastCheckedAt: z.string(),
});
export type ListingFieldState = z.infer<typeof listingFieldStateSchema>;

export const listingSyncRunSchema = z.object({
  id: z.string().min(1),
  siteId: z.string().min(1),
  direction: z.enum(["pull","push","check"]),
  actor: z.string().default("admin"),
  startedAt: z.string(),
  finishedAt: z.string().nullable().default(null),
  result: z.enum(["ok","error"]),
  changes: z.array(z.string()).default([]),
  error: z.string().nullable().default(null),
});
export type ListingSyncRun = z.infer<typeof listingSyncRunSchema>;
