import { createHmac, timingSafeEqual } from "node:crypto";
import type { Product } from "@/lib/sites/types";

export type PricedItem = { productId: string; name: string; unitPriceCents: number; qty: number };
export type CartLine = { productId: string; qty: number };

/** Server-side pricing: cart quantities from the client, prices only from the stored catalog. */
export function resolveCart(products: Product[] | undefined, lines: CartLine[]): { items: PricedItem[]; totalCents: number } {
  const catalog = new Map((products ?? []).filter((p) => p.active !== false).map((p) => [p.id, p]));
  const items: PricedItem[] = [];
  for (const line of lines.slice(0, 50)) {
    if (!Number.isInteger(line.qty) || line.qty < 1 || line.qty > 99) throw new Error("Invalid quantity.");
    const product = catalog.get(line.productId);
    if (!product) throw new Error("A product in the cart is unavailable.");
    items.push({ productId: product.id, name: product.name, unitPriceCents: product.priceCents, qty: line.qty });
  }
  if (!items.length) throw new Error("Your cart is empty.");
  const totalCents = items.reduce((sum, i) => sum + i.unitPriceCents * i.qty, 0);
  return { items, totalCents };
}

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

export function paypalConfigured(): boolean {
  return Boolean(process.env.PAYPAL_CLIENT_ID?.trim() && process.env.PAYPAL_CLIENT_SECRET?.trim());
}

/** Verify a Stripe webhook signature (HMAC-SHA256 over "<timestamp>.<payload>", 5-minute tolerance). */
export function verifyStripeSignature(payload: string, signatureHeader: string | null, secret: string, toleranceSec = 300, nowSec = Math.floor(Date.now() / 1000)): boolean {
  if (!signatureHeader || !secret) return false;
  const parts = Object.fromEntries(signatureHeader.split(",").map((part) => {
    const idx = part.indexOf("=");
    return idx === -1 ? [part, ""] : [part.slice(0, idx), part.slice(idx + 1)];
  })) as { t?: string; v1?: string };
  const timestamp = Number(parts.t);
  if (!parts.t || !parts.v1 || !Number.isFinite(timestamp) || Math.abs(nowSec - timestamp) > toleranceSec) return false;
  const expected = createHmac("sha256", secret).update(`${parts.t}.${payload}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function createStripeCheckoutSession(input: {
  secretKey: string;
  items: PricedItem[];
  currency: string;
  successUrl: string;
  cancelUrl: string;
  orderId: string;
  siteId: string;
}): Promise<{ id: string; url: string }> {
  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("success_url", input.successUrl);
  params.set("cancel_url", input.cancelUrl);
  params.set("metadata[orderId]", input.orderId);
  params.set("metadata[siteId]", input.siteId);
  input.items.forEach((item, i) => {
    params.set(`line_items[${i}][quantity]`, String(item.qty));
    params.set(`line_items[${i}][price_data][currency]`, input.currency.toLowerCase());
    params.set(`line_items[${i}][price_data][unit_amount]`, String(item.unitPriceCents));
    params.set(`line_items[${i}][price_data][product_data][name]`, item.name);
  });
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { authorization: `Bearer ${input.secretKey}`, "content-type": "application/x-www-form-urlencoded" },
    body: params,
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json().catch(() => null) as { id?: string; url?: string; message?: string } | null;
  if (!response.ok || !data?.id || !data?.url) throw new Error(data?.message || "Stripe checkout could not be created.");
  return { id: data.id, url: data.url };
}

let paypalTokenCache: { token: string; expiresAt: number } | undefined;

async function paypalAccessToken(clientId: string, clientSecret: string): Promise<string> {
  if (paypalTokenCache && paypalTokenCache.expiresAt > Date.now() + 30000) return paypalTokenCache.token;
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const response = await fetch("https://api-m.paypal.com/v1/oauth2/token", {
    method: "POST",
    headers: { authorization: `Basic ${basic}`, "content-type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json().catch(() => null) as { access_token?: string; expires_in?: number } | null;
  if (!response.ok || !data?.access_token) throw new Error("PayPal could not be reached.");
  paypalTokenCache = { token: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 300) * 1000 };
  return data.access_token;
}

function paypalBase(): string {
  return process.env.PAYPAL_BASE_URL?.trim() || "https://api-m.paypal.com";
}

export async function createPayPalOrder(input: {
  clientId: string; clientSecret: string;
  items: PricedItem[]; totalCents: number; currency: string;
  returnUrl: string; cancelUrl: string; orderId: string;
}): Promise<{ id: string; approveUrl: string }> {
  const token = await paypalAccessToken(input.clientId, input.clientSecret);
  const response = await fetch(`${paypalBase()}/v2/checkout/orders`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [{
        reference_id: input.orderId,
        custom_id: input.orderId,
        description: `Order ${input.orderId}`,
        amount: {
          currency_code: input.currency.toUpperCase(),
          value: (input.totalCents / 100).toFixed(2),
          breakdown: { item_total: { currency_code: input.currency.toUpperCase(), value: (input.totalCents / 100).toFixed(2) } },
        },
        items: input.items.map((i) => ({
          name: i.name.slice(0, 127), quantity: String(i.qty),
          unit_amount: { currency_code: input.currency.toUpperCase(), value: (i.unitPriceCents / 100).toFixed(2) },
        })),
      }],
      application_context: { return_url: input.returnUrl, cancel_url: input.cancelUrl },
    }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json().catch(() => null) as { id?: string; links?: { rel?: string; href?: string }[] } | null;
  const approveUrl = data?.links?.find((l) => l.rel === "approve")?.href;
  if (!response.ok || !data?.id || !approveUrl) throw new Error("PayPal order could not be created.");
  return { id: data.id, approveUrl };
}

export async function verifyPayPalWebhook(input: {
  clientId: string; clientSecret: string; webhookId: string;
  authAlgo: string; certUrl: string; transmissionId: string; transmissionSig: string; transmissionTime: string; event: unknown;
}): Promise<boolean> {
  try {
    const token = await paypalAccessToken(input.clientId, input.clientSecret);
    const response = await fetch(`${paypalBase()}/v1/notifications/verify-webhook-signature`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        auth_algo: input.authAlgo, cert_url: input.certUrl, transmission_id: input.transmissionId,
        transmission_sig: input.transmissionSig, transmission_time: input.transmissionTime,
        webhook_id: input.webhookId, webhook_event: input.event,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await response.json().catch(() => null) as { verification_status?: string } | null;
    return response.ok && data?.verification_status === "SUCCESS";
  } catch {
    return false;
  }
}
