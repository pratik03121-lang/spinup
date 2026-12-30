import { NextResponse } from "next/server";
import { verifyPayPalWebhook } from "@/lib/commerce/payments";
import { listOrders, markOrderPaid } from "@/lib/commerce/store";
import { recordAudit } from "@/lib/sites/audit-log";
import { readSites } from "@/lib/sites/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PayPalEvent = {
  event_type?: string;
  resource?: {
    id?: string;
    purchase_units?: { custom_id?: string }[];
  };
};

/** PayPal webhook: signature verified via PayPal API, idempotent paid transitions. */
export async function POST(request: Request) {
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim();
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim();
  const webhookId = process.env.PAYPAL_WEBHOOK_ID?.trim();
  if (!clientId || !clientSecret || !webhookId) return NextResponse.json({ error: "Webhook not configured." }, { status: 503 });
  const event = await request.json().catch(() => null) as PayPalEvent | null;
  if (!event) return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  const verified = await verifyPayPalWebhook({
    clientId, clientSecret, webhookId,
    authAlgo: request.headers.get("paypal-auth-algo") ?? "",
    certUrl: request.headers.get("paypal-cert-url") ?? "",
    transmissionId: request.headers.get("paypal-transmission-id") ?? "",
    transmissionSig: request.headers.get("paypal-transmission-sig") ?? "",
    transmissionTime: request.headers.get("paypal-transmission-time") ?? "",
    event,
  });
  if (!verified) return NextResponse.json({ error: "Invalid signature." }, { status: 400 });

  // The internal order id travels in purchase_units[].custom_id (set at order creation).
  const internalId = event.event_type === "PAYMENT.CAPTURE.COMPLETED"
    ? event.resource?.purchase_units?.[0]?.custom_id
    : undefined;
  if (internalId) {
    for (const site of await readSites()) {
      const order = (await listOrders(site.id)).find((o) => o.id === internalId);
      if (!order) continue;
      const before = order.status;
      const paid = await markOrderPaid(site.id, order.id, event.resource?.id);
      if (paid && before !== "paid") {
        await recordAudit({ actorType: "system", actorId: "paypal-webhook", action: "order.paid", entityType: "order", entityId: order.id, summary: `Order paid via PayPal (${paid.totalCents} ${paid.currency})` });
      }
      break;
    }
  }
  return NextResponse.json({ received: true });
}
