import "server-only";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { hasClientDatabase, needsClientDatabase, ordersStore } from "@/lib/client/postgres";
import type { PricedItem } from "./payments";

export type OrderStatus = "pending_payment" | "paid" | "failed" | "fulfilled" | "cancelled" | "refunded";
export type Order = {
  id: string;
  siteId: string;
  status: OrderStatus;
  items: PricedItem[];
  totalCents: number;
  currency: string;
  gateway: "stripe" | "paypal";
  gatewayRef?: string;
  customerEmail?: string;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
};

const ORDERS_DIR = path.join(process.cwd(), "data", "orders");
let queue: Promise<unknown> = Promise.resolve();
function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const run = queue.then(work, work);
  queue = run.then(() => undefined, () => undefined);
  return run;
}
function fileFor(siteId: string): string {
  return path.join(ORDERS_DIR, `${siteId.replace(/[^a-zA-Z0-9_-]/g, "_")}.json`);
}

async function readOrdersFile(siteId: string): Promise<Order[]> {
  try {
    const parsed = JSON.parse(await fs.readFile(fileFor(siteId), "utf8")) as Order[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function writeOrdersFile(siteId: string, orders: Order[]): Promise<void> {
  const file = fileFor(siteId);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temp, JSON.stringify(orders), { mode: 0o600 });
    await fs.rename(temp, file);
  } finally { await fs.rm(temp, { force: true }); }
}

export async function listOrders(siteId: string): Promise<Order[]> {
  if (needsClientDatabase) return [];
  if (hasClientDatabase) return ordersStore.list(siteId);
  return readOrdersFile(siteId);
}

export async function getOrder(siteId: string, orderId: string): Promise<Order | null> {
  return (await listOrders(siteId)).find((o) => o.id === orderId) ?? null;
}

export async function getOrderByGatewayRef(siteId: string, gatewayRef: string): Promise<Order | null> {
  return (await listOrders(siteId)).find((o) => o.gatewayRef === gatewayRef) ?? null;
}

export async function createOrder(input: {
  siteId: string; items: PricedItem[]; totalCents: number; currency: string;
  gateway: Order["gateway"]; gatewayRef?: string; customerEmail?: string;
}): Promise<Order> {
  const now = new Date().toISOString();
  const order: Order = {
    id: `order_${randomUUID()}`,
    siteId: input.siteId, status: "pending_payment", items: input.items,
    totalCents: input.totalCents, currency: input.currency, gateway: input.gateway,
    gatewayRef: input.gatewayRef, customerEmail: input.customerEmail,
    createdAt: now, updatedAt: now,
  };
  if (needsClientDatabase) throw new Error("Orders are unavailable until PostgreSQL is configured.");
  if (hasClientDatabase) { await ordersStore.put(order); return order; }
  await exclusive(async () => {
    const orders = await readOrdersFile(input.siteId);
    await writeOrdersFile(input.siteId, [order, ...orders].slice(0, 1000));
  });
  return order;
}

/** Apply a status transition. Returns null when the order does not exist. */
export async function updateOrderStatus(siteId: string, orderId: string, patch: Partial<Pick<Order, "status" | "gatewayRef">>): Promise<Order | null> {
  if (needsClientDatabase) return null;
  if (hasClientDatabase) {
    const current = await getOrder(siteId, orderId);
    if (!current) return null;
    const next = { ...current, ...patch, updatedAt: new Date().toISOString(), ...(patch.status === "paid" && !current.paidAt ? { paidAt: new Date().toISOString() } : {}) };
    await ordersStore.put(next);
    return next;
  }
  return exclusive(async () => {
    const orders = await readOrdersFile(siteId);
    const index = orders.findIndex((o) => o.id === orderId);
    if (index === -1) return null;
    const current = orders[index];
    const next: Order = {
      ...current, ...patch, updatedAt: new Date().toISOString(),
      ...(patch.status === "paid" && !current.paidAt ? { paidAt: new Date().toISOString() } : {}),
    };
    orders[index] = next;
    await writeOrdersFile(siteId, orders);
    return next;
  });
}

/**
 * Idempotent paid transition used by webhooks: duplicate deliveries and
 * late failure notices for an already-paid order are no-ops.
 */
export async function markOrderPaid(siteId: string, orderId: string, gatewayRef?: string): Promise<Order | null> {
  const current = await getOrder(siteId, orderId);
  if (!current) return null;
  if (current.status === "paid" || current.status === "fulfilled" || current.status === "refunded") return current;
  return updateOrderStatus(siteId, orderId, { status: "paid", ...(gatewayRef ? { gatewayRef } : {}) });
}
