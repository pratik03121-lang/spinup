import { themeTechnologies } from "../sites/plans";
import { z } from "zod";

const isoTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

const launchSubmissionSchema = z.object({
  submittedAt: z.string().regex(isoTimestamp),
  sections: z.array(z.object({
    sectionId: z.string().min(1).max(160),
    title: z.string().max(160),
    body: z.string().max(5000),
    image: z.string().max(500),
    imageAlt: z.string().max(300),
    primaryLabel: z.string().max(80),
    secondaryLabel: z.string().max(80),
  })).max(40),
});

const addonRequestSchema = z.object({
  id: z.string().uuid(),
  addon: z.enum(["backlinks", "guest-posts", "ai-seo", "geo", "website-assistant"]),
  requestedAt: z.string().regex(isoTimestamp),
  status: z.enum(["requested", "in_progress", "complete", "approved", "rejected"]),
});

export const clientAccountSchema = z.object({
  id: z.string().regex(/^client_[\da-f-]{36}$/i),
  email: z.string().trim().email().max(254),
  passwordHash: z.string().regex(/^scrypt\$1\$[\da-f]{32}\$[\da-f]{128}$/i),
  siteId: z.string().min(1).max(160),
  employeeId: z.string().regex(/^employee_[\da-f-]{36}$/i).nullable().optional(),
  selectedPlan: z.enum(["starter", "growth", "pro", "custom"]).nullable().optional(),
  selectedTechnology: z.enum(themeTechnologies).optional(),
  technologyRequest: z.string().max(500).optional(),
  selectedThemeId: z.string().max(120).nullable().optional(),
  isActive: z.boolean(),
  sessionVersion: z.string().uuid(),
  credentialsSentAt: z.string().regex(isoTimestamp).nullable(),
  welcomeCompletedAt: z.string().regex(isoTimestamp).nullable().optional(),
  launchStage: z.enum(["setup", "submitted", "in_progress", "live"]).optional(),
  launchSubmittedAt: z.string().regex(isoTimestamp).nullable().optional(),
  launchStartedAt: z.string().regex(isoTimestamp).nullable().optional(),
  launchCompletedAt: z.string().regex(isoTimestamp).nullable().optional(),
  launchSubmission: launchSubmissionSchema.nullable().optional(),
  addonRequests: z.array(addonRequestSchema).max(50).optional(),
  createdAt: z.string().regex(isoTimestamp),
  updatedAt: z.string().regex(isoTimestamp),
}).transform(({
  welcomeCompletedAt,
  launchStage,
  launchSubmittedAt,
  launchStartedAt,
  launchCompletedAt,
  launchSubmission,
  addonRequests,
  employeeId,
  ...account
}) => ({
  ...account,
  employeeId: employeeId ?? null,
  welcomeCompletedAt: welcomeCompletedAt === undefined ? account.createdAt : welcomeCompletedAt,
  launchStage: launchStage ?? "live",
  launchSubmittedAt: launchSubmittedAt ?? null,
  launchStartedAt: launchStartedAt ?? null,
  launchCompletedAt: launchCompletedAt ?? null,
  launchSubmission: launchSubmission ?? null,
  addonRequests: addonRequests ?? [],
}));

export const clientAccountsDatabaseSchema = z.object({
  updated_at: z.string().regex(isoTimestamp),
  clients: z.array(clientAccountSchema),
}).superRefine((database, context) => {
  const emails = new Set<string>();
  const ids = new Set<string>();
  for (const [index, account] of database.clients.entries()) {
    const email = account.email.toLowerCase();
    if (emails.has(email)) {
      context.addIssue({
        code: "custom",
        path: ["clients", index, "email"],
        message: "Client email addresses must be unique.",
      });
    }
    if (ids.has(account.id)) {
      context.addIssue({
        code: "custom",
        path: ["clients", index, "id"],
        message: "Client IDs must be unique.",
      });
    }
    emails.add(email);
    ids.add(account.id);
  }
});
