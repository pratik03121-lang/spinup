import { z } from "zod";

export const formCopy = {
  contactTitle: "Get in touch",
  contactIntro: "Send a question or tell us how we can help.",
  nameLabel: "Your name",
  emailLabel: "Email address",
  phoneLabel: "Phone (optional)",
  messageLabel: "Message",
  contactButton: "Send message",
  contactThanks: "Thank you. Your message has been received.",
  preferredDateLabel: "Preferred date (optional)",
  preferredTimeLabel: "Preferred time (optional)",
  serviceLabel: "Service (optional)",
  subscribeTitle: "Stay in the loop",
  subscribeIntro: "Get news and updates in your inbox.",
  consent: "I agree to receive email updates from this business.",
  subscribeButton: "Subscribe",
  subscribeThanks: "Thank you for subscribing.",
};
export type CopyKey = keyof typeof formCopy;
export const formKeys = Object.keys(formCopy) as CopyKey[];
export const formsSchema = z.object({
  contact: z.boolean().default(true),
  subscribe: z.boolean().default(true),
  phone: z.boolean().default(true),
  privacyUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(2048)]).default(""),
  notifyEmail: z.union([z.literal(""), z.email().max(254)]).default(""),
  webhookUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(2048)]).default(""),
  ...Object.fromEntries(formKeys.map(key => [key, z.string().trim().min(1).max(300).default(formCopy[key])])) as
    Record<CopyKey, z.ZodDefault<z.ZodString>>,
});
export type FormSettings = z.infer<typeof formsSchema>;
export const defaultForms = formsSchema.parse({});
export type LeadKind = "contact" | "subscribe";
export const LEAD_STATUSES = ["new", "read", "contacted", "archived", "spam"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type LeadNote = { at: string; by: string; actor: "admin" | "employee"; text: string };
export type Lead = {
  id: string; kind: LeadKind; email: string; created: string; page: string;
  name?: string; phone?: string; message?: string; consent?: string;
  // Pipeline fields (optional on disk for back-compat; normalizeLead fills defaults on read)
  siteId?: string; createdAt?: string; status?: LeadStatus;
  sourcePage?: string; sourcePath?: string; service?: string;
  preferredDate?: string; preferredTime?: string;
  assigneeEmployeeId?: string | null; notes?: LeadNote[];
  meta?: { userAgent?: string; referrer?: string; timezone?: string };
};

export function isLeadStatus(value: unknown): value is LeadStatus {
  return typeof value === "string" && (LEAD_STATUSES as readonly string[]).includes(value);
}

/** Fill pipeline defaults for leads stored before status/assignment existed. Idempotent. */
export function normalizeLead(raw: Lead, siteId?: string): Lead {
  const createdAt = raw.createdAt || raw.created;
  return {
    ...raw,
    siteId: raw.siteId || siteId,
    createdAt,
    created: raw.created || createdAt,
    status: isLeadStatus(raw.status) ? raw.status : "new",
    sourcePage: raw.sourcePage || raw.page,
    sourcePath: raw.sourcePath || raw.page,
    assigneeEmployeeId: raw.assigneeEmployeeId ?? null,
    notes: Array.isArray(raw.notes) ? raw.notes.filter((n) => n && typeof n.text === "string" && typeof n.at === "string") : [],
  };
}
