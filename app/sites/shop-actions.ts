"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { planFor } from "@/lib/sites/plans";
import { getPublishedSiteBySlug } from "@/lib/sites/store";
import { SITE_URL } from "@/lib/site";
import { createOrder, updateOrderStatus } from "@/lib/commerce/store";
import {
  createPayPalOrder, createStripeCheckoutSession, paypalConfigured, resolveCart, stripeConfigured,
} from "@/lib/commerce/payments";

const cartSchema = z.array(z.object({
  productId: z.string().min(1).max(80),
  qty: z.number().int().min(1).max(99),
})).min(1).max(50);

function backUrl(slug: string, page: string, result: string): string {
  return `/sites/${slug}${page && page !== "home" ? `/${page}` : ""}?checkout=${result}`;
}

async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || (host?.includes("localhost") ? "http" : "https");
  return host ? `${proto}://${host.split(",")[0].trim()}` : SITE_URL;
}

/** Create an order from server-priced cart lines and redirect to the hosted gateway checkout. */
export async function createCheckoutAction(data: FormData): Promise<void> {
  const slug = String(data.get("slug") ?? "");
  const page = String(data.get("page") ?? "home");
  const site = await getPublishedSiteBySlug(slug);
  if (!site) redirect("/locations");

  const store = site.store;
  if (!store?.enabled || !planFor(site).onlineStore) redirect(backUrl(slug, page, "unavailable"));
  const gateway = stripeConfigured() ? "stripe" : paypalConfigured() ? "paypal" : null;
  if (!gateway || !store) redirect(backUrl(slug, page, "unavailable"));

  let lines: z.infer<typeof cartSchema>;
  try { lines = cartSchema.parse(JSON.parse(String(data.get("cart") ?? "[]"))); }
  catch { redirect(backUrl(slug, page, "invalid")); throw new Error("unreachable"); }
  let priced: ReturnType<typeof resolveCart>;
  try { priced = resolveCart(store.products, lines); }
  catch { redirect(backUrl(slug, page, "invalid")); throw new Error("unreachable"); }

  const emailRaw = String(data.get("customerEmail") ?? "").trim().toLowerCase();
  const customerEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw) && emailRaw.length <= 254 ? emailRaw : undefined;
  const base = await origin();
  const successUrl = `${base}${backUrl(slug, page, "success")}`;
  const cancelUrl = `${base}${backUrl(slug, page, "cancelled")}`;

  const order = await createOrder({
    siteId: site.id, items: priced.items, totalCents: priced.totalCents,
    currency: store.currency, gateway, customerEmail,
  });

  try {
    if (gateway === "stripe") {
      const session = await createStripeCheckoutSession({
        secretKey: process.env.STRIPE_SECRET_KEY!.trim(), items: priced.items,
        currency: store.currency, successUrl, cancelUrl, orderId: order.id, siteId: site.id,
      });
      await updateOrderStatus(site.id, order.id, { gatewayRef: session.id });
      redirect(session.url);
    }
    const paypal = await createPayPalOrder({
      clientId: process.env.PAYPAL_CLIENT_ID!.trim(), clientSecret: process.env.PAYPAL_CLIENT_SECRET!.trim(),
      items: priced.items, totalCents: priced.totalCents, currency: store.currency,
      returnUrl: successUrl, cancelUrl, orderId: order.id,
    });
    await updateOrderStatus(site.id, order.id, { gatewayRef: paypal.id });
    redirect(paypal.approveUrl);
  } catch (error) {
    // redirect() works by throwing — never swallow it into the failure path.
    if (error && typeof error === "object" && "digest" in error && String((error as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT")) throw error;
    await updateOrderStatus(site.id, order.id, { status: "failed" });
    redirect(backUrl(slug, page, "failed"));
  }
}
