import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

export type WebhookEndpoint = {
  id: string;
  siteId: string;
  url: string;
  secret: string;
  events: string[];
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
};

export type WebhookDelivery = {
  id: string;
  endpointId: string;
  siteId: string;
  event: string;
  eventId: string;
  status: "pending" | "succeeded" | "failed";
  attempts: number;
  lastStatusCode?: number;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
};

type WebhookDb = { endpoints: WebhookEndpoint[]; deliveries: WebhookDelivery[] };

const FILE = path.join(process.cwd(), "data", "webhooks.json");
let queue: Promise<unknown> = Promise.resolve();
const exclusive = <T>(work: () => Promise<T>): Promise<T> => {
  const run = queue.then(work, work);
  queue = run.then(() => undefined, () => undefined);
  return run;
};

async function readDb(): Promise<WebhookDb> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as WebhookDb;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return { endpoints: [], deliveries: [] };
    throw e;
  }
}
async function writeDb(db: WebhookDb) {
  const tmp = `${FILE}.${randomUUID()}.tmp`;
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(tmp, JSON.stringify(db, null, 2) + "\n", "utf8");
  await fs.rename(tmp, FILE);
}

export async function listWebhookEndpoints(siteId: string): Promise<WebhookEndpoint[]> {
  const db = await readDb();
  return db.endpoints.filter((e) => e.siteId === siteId).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}

export async function upsertWebhookEndpoint(input: Omit<WebhookEndpoint, "id"|"createdAt"|"updatedAt"|"secret"> & { id?: string; secret?: string }): Promise<WebhookEndpoint> {
  return exclusive(async () => {
    const db = await readDb();
    const now = new Date().toISOString();
    const existing = input.id ? db.endpoints.find((e) => e.id === input.id && e.siteId === input.siteId) : undefined;
    const endpoint: WebhookEndpoint = {
      id: existing?.id ?? randomUUID(),
      siteId: input.siteId,
      url: input.url.trim(),
      secret: existing?.secret ?? input.secret ?? randomUUID().replace(/-/g, "") + randomUUID().replace(/-/g, ""),
      events: Array.from(new Set(input.events.map((e)=>e.trim()).filter(Boolean))),
      enabled: input.enabled,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      createdBy: input.createdBy ?? existing?.createdBy,
    };
    const idx = db.endpoints.findIndex((e) => e.id === endpoint.id);
    if (idx === -1) db.endpoints.push(endpoint); else db.endpoints[idx] = endpoint;
    await writeDb(db);
    return endpoint;
  });
}

export async function deleteWebhookEndpoint(siteId: string, id: string): Promise<void> {
  return exclusive(async () => {
    const db = await readDb();
    db.endpoints = db.endpoints.filter((e) => !(e.id === id && e.siteId === siteId));
    await writeDb(db);
  });
}

export async function listWebhookDeliveries(siteId: string, limit = 50): Promise<WebhookDelivery[]> {
  const db = await readDb();
  return db.deliveries.filter((d) => d.siteId === siteId).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}

function sign(secret: string, body: string) {
  return createHmac("sha256", secret).update(body).digest("hex");
}

function isBlockedUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return true;
    const host = u.hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1" || host.endsWith(".local") || host.startsWith("10.") || host.startsWith("192.168.") || /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);
  } catch { return true; }
}

export async function dispatchWebhookEvent(siteId: string, event: string, payload: Record<string, unknown>) {
  const db = await readDb();
  const targets = db.endpoints.filter((e) => e.siteId === siteId && e.enabled && e.events.includes(event));
  if (targets.length === 0) return;
  const eventId = String(payload.eventId || randomUUID());
  await Promise.all(targets.map(async (endpoint) => {
    const delivery: WebhookDelivery = { id: randomUUID(), endpointId: endpoint.id, siteId, event, eventId, status: "pending", attempts: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    const body = JSON.stringify({ eventId, type: event, occurredAt: new Date().toISOString(), siteId, version: 1, data: payload });
    if (isBlockedUrl(endpoint.url)) {
      delivery.status = "failed"; delivery.lastError = "Blocked URL"; delivery.attempts = 1;
    } else {
      for (let attempt = 1; attempt <= 3; attempt++) {
        delivery.attempts = attempt;
        try {
          const res = await fetch(endpoint.url, {
            method: "POST",
            headers: { "content-type": "application/json", "x-spinup-event": event, "x-spinup-event-id": eventId, "x-spinup-signature": `sha256=${sign(endpoint.secret, body)}` },
            body,
            signal: AbortSignal.timeout(5000),
          });
          delivery.lastStatusCode = res.status;
          if (res.ok) { delivery.status = "succeeded"; delivery.lastError = undefined; break; }
          delivery.lastError = `HTTP ${res.status}`;
        } catch (e) {
          delivery.lastError = e instanceof Error ? e.message : "Delivery failed";
        }
        if (attempt < 3) await new Promise((r) => setTimeout(r, attempt * 500));
      }
      if (delivery.status !== "succeeded") delivery.status = "failed";
    }
    delivery.updatedAt = new Date().toISOString();
    await exclusive(async () => {
      const latest = await readDb();
      latest.deliveries.unshift(delivery);
      latest.deliveries = latest.deliveries.slice(0, 500);
      await writeDb(latest);
    });
  }));
}
