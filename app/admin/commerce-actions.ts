"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdmin } from "@/lib/admin/auth";
import { planFor } from "@/lib/sites/plans";
import { recordAudit } from "@/lib/sites/audit-log";
import { getSite, updateSite } from "@/lib/sites/store";
import type { Product } from "@/lib/sites/types";
import { updateOrderStatus } from "@/lib/commerce/store";
import type { OrderStatus } from "@/lib/commerce/store";

function field(data: FormData, name: string): string {
  return String(data.get(name) ?? "").trim();
}

function back(siteId: string, message?: string): string {
  return `/admin/sites/${siteId}?tab=commerce${message ? `&commerceError=${encodeURIComponent(message)}` : ""}`;
}

async function requireCommerceSite(siteId: string) {
  const site = await getSite(siteId);
  if (!site) redirect("/admin/sites");
  if (!planFor(site).onlineStore) redirect(back(siteId, `${planFor(site).name} does not include an online store. Upgrade to Pro to sell products.`));
  return site;
}

function audit(action: string, entityId: string, summary: string) {
  return recordAudit({ actorType: "admin", actorId: "master-admin", action, entityType: "order", entityId, summary });
}

export async function saveProductAction(data: FormData): Promise<void> {
  await assertAdmin();
  const siteId = field(data, "siteId");
  const site = await requireCommerceSite(siteId);
  const name = field(data, "name");
  const price = Number(field(data, "price"));
  if (!name || !Number.isFinite(price) || price < 0) redirect(back(siteId, "Enter a product name and a valid price."));
  const product: Product = {
    id: field(data, "productId") || `prod_${randomUUID().slice(0, 12)}`,
    name: name.slice(0, 160),
    priceCents: Math.round(price * 100),
    description: field(data, "description").slice(0, 500) || undefined,
    image: field(data, "image") || undefined,
    active: data.has("active"),
  };
  if (product.image && !/^\/(?:images|uploads)\//.test(product.image)) redirect(back(siteId, "Product image must be an uploaded or stock image path."));
  await updateSite(siteId, (current) => {
    const store = current.store ?? { enabled: true, currency: "USD", gateways: [] };
    const products = [...(store.products ?? [])];
    const index = products.findIndex((p) => p.id === product.id);
    if (index === -1) products.push(product); else products[index] = product;
    return { ...current, store: { ...store, enabled: true, products } };
  });
  await recordAudit({ actorType: "admin", actorId: "master-admin", action: "product.saved", entityType: "site", entityId: siteId, summary: `Saved product ${name} on ${site.business.name}` });
  revalidatePath(`/admin/sites/${siteId}`);
  redirect(back(siteId));
}

export async function deleteProductAction(data: FormData): Promise<void> {
  await assertAdmin();
  const siteId = field(data, "siteId");
  await requireCommerceSite(siteId);
  const productId = field(data, "productId");
  await updateSite(siteId, (current) => ({
    ...current,
    store: current.store ? { ...current.store, products: (current.store.products ?? []).filter((p) => p.id !== productId) } : current.store,
  }));
  await recordAudit({ actorType: "admin", actorId: "master-admin", action: "product.deleted", entityType: "site", entityId: siteId, summary: `Deleted product ${productId}` });
  revalidatePath(`/admin/sites/${siteId}`);
  redirect(back(siteId));
}

const ADMIN_ORDER_STATUSES: OrderStatus[] = ["fulfilled", "refunded", "cancelled"];

export async function setOrderStatusAction(data: FormData): Promise<void> {
  await assertAdmin();
  const siteId = field(data, "siteId");
  const orderId = field(data, "orderId");
  const status = field(data, "status") as OrderStatus;
  if (!ADMIN_ORDER_STATUSES.includes(status)) redirect(back(siteId, "Choose fulfilled, refunded or cancelled."));
  const updated = await updateOrderStatus(siteId, orderId, { status });
  if (!updated) redirect(back(siteId, "Order not found."));
  await audit("order.status_changed", orderId, `Order set to ${status} by admin`);
  revalidatePath(`/admin/sites/${siteId}`);
  redirect(back(siteId));
}
