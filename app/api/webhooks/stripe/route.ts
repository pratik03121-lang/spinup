import { NextResponse } from "next/server";
import { verifyStripeSignature } from "@/lib/commerce/payments";
import { getOrder, markOrderPaid, updateOrderStatus } from "@/lib/commerce/store";
import { recordAudit } from "@/lib/sites/audit-log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type StripeEvent = {
  type?: string;
  data?: { object?: { id?: string; payment_intent?: string; metadata?: { orderId?: string; siteId?: string } } };
};

/** Stripe webhook: signed, idempotent paid transitions only (server-side). */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "Webhook not configured." }, { status: 503 });
  const payload = await request.text();
  if (!verifyStripeSignature(payload, request.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }
  let event: StripeEvent;
  try { event = JSON.parse(payload) as StripeEvent; }
  catch { return NextResponse.json({ error: "Invalid payload." }, { status: 400 }); }

  const obj = event.data?.object;
  const orderId = obj?.metadata?.orderId;
  const siteId = obj?.metadata?.siteId;
  if (orderId && siteId) {
    if (event.type === "checkout.session.completed") {
      const before = await getOrder(siteId, orderId);
      const paid = await markOrderPaid(siteId, orderId, obj.payment_intent || obj.id);
      if (paid && before?.status !== "paid") {
        await recordAudit({ actorType: "system", actorId: "stripe-webhook", action: "order.paid", entityType: "order", entityId: orderId, summary: `Order paid via Stripe (${paid.totalCents} ${paid.currency})` });
      }
    } else if (event.type === "payment_intent.payment_failed") {
      const current = await getOrder(siteId, orderId);
      if (current?.status === "pending_payment") {
        await updateOrderStatus(siteId, orderId, { status: "failed" });
        await recordAudit({ actorType: "system", actorId: "stripe-webhook", action: "order.failed", entityType: "order", entityId: orderId, summary: "Stripe payment failed" });
      }
    }
  }
  return NextResponse.json({ received: true });
}
