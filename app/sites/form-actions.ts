"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { defaultForms, type Lead } from "@/lib/sites/forms";
import { changeInbox, findSiteByDomain, getPublishedSiteBySlug } from "@/lib/sites/store";
import { requestHostname } from "@/lib/sites/request";
import { isSmtpConfigured, sendLeadNotificationEmail } from "@/lib/client/email";
import { SITE_URL } from "@/lib/site";
import { dispatchWebhookEvent } from "@/lib/integrations/webhooks";
import { emitEvent } from "@/lib/notifications/emit";

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const optionalDate = z.string().trim().max(10).regex(/^$|^\d{4}-\d{2}-\d{2}$/).default("");
const optionalTime = z.string().trim().max(5).regex(/^$|^\d{2}:\d{2}$/).default("");
const attr = (max = 200) => z.string().trim().max(max).optional().or(z.literal(""));
const attributionSchema = z.object({
  utmSource: attr(200), utmMedium: attr(200), utmCampaign: attr(200), utmTerm: attr(200), utmContent: attr(200),
  gclid: attr(500), gbraid: attr(500), wbraid: attr(500), landingPath: attr(500),
});
const contact = z.object({
  email, name: z.string().trim().min(1).max(100),
  phone: z.string().trim().max(40).default(""), message: z.string().trim().min(1).max(4000),
  service: z.string().trim().max(80).default(""),
  preferredDate: optionalDate, preferredTime: optionalTime,
}).merge(attributionSchema);
const subscribe = z.object({ email, consent: z.literal("yes") }).merge(attributionSchema);
const recent = new Map<string, number[]>();

async function notifyNewLead(site: Awaited<ReturnType<typeof getPublishedSiteBySlug>>, entry: Lead) {
  if (!site) return;
  // PII-safe logs: identifiers only, never message/contact contents.
  const logFailure = (what: string) => console.error(`${what} failed`, { site: site.slug, leadId: entry.id });
  const settings = site.forms ?? defaultForms;
  if (isSmtpConfigured()) {
    const to = settings.notifyEmail || site.business.contact.email;
    try {
      await sendLeadNotificationEmail({
        to, siteName: site.business.name, inboxUrl: `${SITE_URL}/admin/sites/${site.id}?tab=forms`, lead: entry,
      });
    } catch { logFailure("Lead notification email"); }
  }
  const payload = {
    type: "lead.created",
    eventId: entry.id,
    site: { id: site.id, slug: site.slug, name: site.business.name },
    lead: {
      id: entry.id, kind: entry.kind, status: "new", page: entry.page,
      name: entry.name, email: entry.email, phone: entry.phone, message: entry.message,
      service: entry.service, preferredDate: entry.preferredDate, preferredTime: entry.preferredTime,
      createdAt: entry.createdAt,
    },
  };
  if (settings.webhookUrl) {
    try {
      const response = await fetch(settings.webhookUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: AbortSignal.timeout(5000),
        body: JSON.stringify(payload),
      });
      if (!response.ok) logFailure("Lead webhook");
    } catch { logFailure("Lead webhook"); }
  }
  try {
    await dispatchWebhookEvent(site.id, "lead.created", payload);
  } catch { logFailure("Integration webhook dispatch"); }
}

export async function submitLead(slug: string, page: string, kind: string, _: { ok: boolean; message: string }, data: FormData) {
  const fail = (message: string) => ({ ok: false, message });
  if (typeof slug !== "string" || (kind !== "contact" && kind !== "subscribe") || data.get("company_url")) {
    return fail("Invalid form submission.");
  }
  const site = await getPublishedSiteBySlug(slug);
  const mapped = await findSiteByDomain(await requestHostname());
  if (!site || (mapped && mapped.id !== site.id) || !site.pages.some(p => p.slug === page)) {
    return fail("This form is unavailable.");
  }
  const settings = site.forms ?? defaultForms;
  if (!settings[kind]) return fail("This form is closed.");
  const parsed = (kind === "contact" ? contact : subscribe).safeParse(Object.fromEntries(data));
  if (!parsed.success) return fail("Check the required fields and enter a valid email address.");
  const now = Date.now();
  const requestHeaders = await headers();
  const ip = requestHeaders.get("x-forwarded-for")?.split(",")[0] || "local";
  const key = `${site.id}:${ip}`;
  const attempts = (recent.get(key) ?? []).filter(t => now - t < 60000);
  if (attempts.length >= 8) return fail("Please wait a minute before trying again.");
  if (recent.size >= 5000) recent.clear();
  recent.set(key, [...attempts, now]);
  const createdAt = new Date().toISOString();
  const referrer = requestHeaders.get("referer")?.slice(0, 500);
  const clean = (v?: string) => v && v.trim() ? v.trim().slice(0, 500) : undefined;
  const entry: Lead = {
    id: randomUUID(), kind, page, created: createdAt, createdAt, email: parsed.data.email,
    siteId: site.id, status: "new", sourcePage: page, sourcePath: clean(parsed.data.landingPath) || page,
    meta: {
      userAgent: requestHeaders.get("user-agent")?.slice(0, 300),
      referrer,
      timezone: site.business.hours.timezone,
    },
    attribution: {
      utmSource: clean(parsed.data.utmSource), utmMedium: clean(parsed.data.utmMedium), utmCampaign: clean(parsed.data.utmCampaign),
      utmTerm: clean(parsed.data.utmTerm), utmContent: clean(parsed.data.utmContent),
      gclid: clean(parsed.data.gclid), gbraid: clean(parsed.data.gbraid), wbraid: clean(parsed.data.wbraid),
      landingPath: clean(parsed.data.landingPath) || page, referrer,
      firstTouchAt: createdAt, lastTouchAt: createdAt,
    },
  };
  if ("name" in parsed.data) {
    entry.name = parsed.data.name;
    entry.message = parsed.data.message;
    if (settings.phone) entry.phone = parsed.data.phone;
    if (parsed.data.service) entry.service = parsed.data.service;
    if (parsed.data.preferredDate) entry.preferredDate = parsed.data.preferredDate;
    if (parsed.data.preferredTime) entry.preferredTime = parsed.data.preferredTime;
  } else entry.consent = settings.consent;
  let stored = false;
  try {
    await changeInbox(site.id, entries => {
      if (kind === "subscribe" && entries.some(e => e.kind === kind && e.email === entry.email)) return entries;
      if (kind === "contact" && entries.some(e => e.kind === "contact" && e.email === entry.email &&
        e.message === entry.message && now - Date.parse(e.created) < 60000)) return entries;
      if (entries.filter(e => now - Date.parse(e.created) < 60000).length >= 100) throw new Error("Busy");
      stored = true;
      return [entry, ...entries];
    });
  } catch { return fail("Your submission could not be saved. Please try again later."); }
  // Never block or fail the visitor's submission on notification delivery.
  if (stored) {
    after(() => notifyNewLead(site, entry));
    after(() => emitEvent({
      type: "lead.received",
      stage: "new",
      siteId: site.id,
      entityType: "lead",
      entityId: entry.id,
      title: kind === "subscribe" ? "New subscriber" : "New inquiry received",
      body: `${site.business.name} received a new ${kind === "subscribe" ? "newsletter signup" : "contact inquiry"}.`,
      severity: "info",
      actorType: "system",
      actorId: null,
      hrefs: {
        admin: `/admin/sites/${site.id}?tab=forms`,
        client: "/client/inbox",
        employee: "/employee/inbox",
      },
      includeClient: true,
      includeEmployee: true,
      dedupeKey: `lead:${entry.id}:received`,
    }));
  }
  return { ok: true, message: kind === "contact" ? settings.contactThanks : settings.subscribeThanks };
}
