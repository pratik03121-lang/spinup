"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { z } from "zod";
import { defaultForms, type Lead } from "@/lib/sites/forms";
import { changeInbox, findSiteByDomain, getPublishedSiteBySlug } from "@/lib/sites/store";
import { requestHostname } from "@/lib/sites/request";

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const contact = z.object({
  email, name: z.string().trim().min(1).max(100),
  phone: z.string().trim().max(40).default(""), message: z.string().trim().min(1).max(4000),
});
const subscribe = z.object({ email, consent: z.literal("yes") });
const recent = new Map<string, number[]>();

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
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] || "local";
  const key = `${site.id}:${ip}`;
  const attempts = (recent.get(key) ?? []).filter(t => now - t < 60000);
  if (attempts.length >= 8) return fail("Please wait a minute before trying again.");
  if (recent.size >= 5000) recent.clear();
  recent.set(key, [...attempts, now]);
  const entry: Lead = { id: randomUUID(), kind, page, created: new Date().toISOString(), email: parsed.data.email };
  if ("name" in parsed.data) {
    entry.name = parsed.data.name;
    entry.message = parsed.data.message;
    if (settings.phone) entry.phone = parsed.data.phone;
  } else entry.consent = settings.consent;
  try {
    await changeInbox(site.id, entries => {
      if (kind === "subscribe" && entries.some(e => e.kind === kind && e.email === entry.email)) return entries;
      if (entries.filter(e => now - Date.parse(e.created) < 60000).length >= 100) throw new Error("Busy");
      return [entry, ...entries];
    });
  } catch { return fail("Your submission could not be saved. Please try again later."); }
  return { ok: true, message: kind === "contact" ? settings.contactThanks : settings.subscribeThanks };
}
