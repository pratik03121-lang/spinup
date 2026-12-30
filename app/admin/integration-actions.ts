"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin/auth";
import { deleteWebhookEndpoint, dispatchWebhookEvent, listWebhookEndpoints, upsertWebhookEndpoint } from "@/lib/integrations/webhooks";

function s(v: FormDataEntryValue | null) { return String(v ?? "").trim(); }

export async function saveWebhookEndpointAction(formData: FormData) {
  await requireAdmin();
  const siteId = s(formData.get("siteId"));
  const id = s(formData.get("id")) || undefined;
  const url = s(formData.get("url"));
  const events = s(formData.get("events")).split(",").map((x) => x.trim()).filter(Boolean);
  const enabled = formData.get("enabled") === "on" || formData.get("enabled") === "true";
  if (!siteId || !url) return;
  await upsertWebhookEndpoint({ id, siteId, url, events: events.length ? events : ["lead.created"], enabled, createdBy: "admin" });
  revalidatePath(`/admin/sites/${siteId}/integrations`);
}

export async function deleteWebhookEndpointAction(formData: FormData) {
  await requireAdmin();
  const siteId = s(formData.get("siteId"));
  const id = s(formData.get("id"));
  if (!siteId || !id) return;
  await deleteWebhookEndpoint(siteId, id);
  revalidatePath(`/admin/sites/${siteId}/integrations`);
}

export async function testWebhookEndpointAction(formData: FormData) {
  await requireAdmin();
  const siteId = s(formData.get("siteId"));
  if (!siteId) return;
  await dispatchWebhookEvent(siteId, "lead.created", {
    eventId: `test-${Date.now()}`,
    site: { id: siteId },
    lead: { id: "test", kind: "contact", status: "new", name: "Test User", email: "test@example.com", message: "Test webhook delivery from SpinUp admin.", createdAt: new Date().toISOString() },
    test: true,
  });
  revalidatePath(`/admin/sites/${siteId}/integrations`);
}
