import { z } from "zod";

export const analyticsConnectionSchema = z.object({
  siteId: z.string().min(1),
  ga4PropertyId: z.string().trim().max(120).default(""),
  gscSiteUrl: z.string().trim().max(500).default(""),
  enabledEvents: z.array(z.string().min(1)).default(["generate_lead", "click_phone", "click_directions", "click_cta_primary", "click_cta_secondary", "click_catalog"]),
  status: z.enum(["not_connected", "connected", "error"]).default("not_connected"),
  lastSyncAt: z.string().nullable().default(null),
  lastError: z.string().max(1000).nullable().default(null),
  updatedAt: z.string(),
  createdAt: z.string(),
});
export type AnalyticsConnection = z.infer<typeof analyticsConnectionSchema>;

export const oauthTokenSchema = z.object({
  siteId: z.string().min(1),
  provider: z.enum(["google"]),
  encryptedRefreshToken: z.string().min(1),
  encryptedAccessToken: z.string().optional(),
  scope: z.string().default(""),
  expiresAt: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type OAuthTokenRecord = z.infer<typeof oauthTokenSchema>;

export const analyticsSnapshotSchema = z.object({
  siteId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  source: z.enum(["ga4", "gsc"]),
  metrics: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
});
export type AnalyticsSnapshotDaily = z.infer<typeof analyticsSnapshotSchema>;

export const leadAttributionSchema = z.object({
  utmSource: z.string().max(200).optional(),
  utmMedium: z.string().max(200).optional(),
  utmCampaign: z.string().max(200).optional(),
  utmTerm: z.string().max(200).optional(),
  utmContent: z.string().max(200).optional(),
  gclid: z.string().max(500).optional(),
  gbraid: z.string().max(500).optional(),
  wbraid: z.string().max(500).optional(),
  landingPath: z.string().max(500).optional(),
  referrer: z.string().max(500).optional(),
  firstTouchAt: z.string().optional(),
  lastTouchAt: z.string().optional(),
}).partial();
export type LeadAttribution = z.infer<typeof leadAttributionSchema>;
