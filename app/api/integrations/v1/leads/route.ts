import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { changeInbox, getSiteBySlug } from "@/lib/sites/store";
import { dispatchWebhookEvent } from "@/lib/integrations/webhooks";
import { emitEvent } from "@/lib/notifications/emit";

export async function POST(request: Request) {
  const required = process.env.INTEGRATION_API_KEY?.trim();
  const auth = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!required || !auth || auth !== required) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const siteId = String(body?.siteId || body?.siteSlug || "").trim();
  if (!siteId) return NextResponse.json({ error: "siteId or siteSlug required" }, { status: 400 });
  const site = await getSiteBySlug(siteId) || await (await import("@/lib/sites/store")).getSite(siteId);
  if (!site) return NextResponse.json({ error: "Site not found" }, { status: 404 });
  const now = new Date().toISOString();
  const email = String(body?.email || "").trim().toLowerCase();
  const name = String(body?.name || "").trim().slice(0, 100);
  const message = String(body?.message || "").trim().slice(0, 4000);
  if (!email || !name) return NextResponse.json({ error: "name and email required" }, { status: 400 });
  const lead = {
    id: randomUUID(), kind: "contact" as const, page: String(body?.page || "api"), created: now, createdAt: now,
    email, name, message, phone: String(body?.phone || "").trim().slice(0,40),
    siteId: site.id, status: "new" as const, sourcePage: "api", sourcePath: "/api/integrations/v1/leads",
    meta: { referrer: "api" }, attribution: { landingPath: "/api/integrations/v1/leads", firstTouchAt: now, lastTouchAt: now },
  };
  await changeInbox(site.id, (entries) => [lead, ...entries]);
  await dispatchWebhookEvent(site.id, "lead.created", { eventId: lead.id, site: { id: site.id, slug: site.slug, name: site.business.name }, lead, source: "inbound_api" }).catch(() => {});
  await emitEvent({
    type: "lead.received",
    stage: "new",
    siteId: site.id,
    entityType: "lead",
    entityId: lead.id,
    title: "New inquiry received",
    body: `${site.business.name} received a new contact inquiry.`,
    severity: "info",
    actorType: "system",
    actorId: "integration-api",
    hrefs: { admin: `/admin/sites/${site.id}?tab=forms`, client: "/client/inbox", employee: "/employee/inbox" },
    includeClient: true,
    includeEmployee: true,
    dedupeKey: `lead:${lead.id}:received`,
  });
  return NextResponse.json({ ok: true, leadId: lead.id });
}
