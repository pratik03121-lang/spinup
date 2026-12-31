import "server-only";

import { clientsForSite } from "@/lib/client/store";
import { createNotifications } from "./store";
import type { NotificationInput, NotificationSeverity, NotificationEntityType } from "./types";

type EmitEventInput = {
  type: string;
  stage: string;
  siteId?: string | null;
  entityType: NotificationEntityType;
  entityId: string;
  title: string;
  body: string;
  severity?: NotificationSeverity;
  actorType?: "system" | "admin" | "client" | "employee";
  actorId?: string | null;
  dedupeKey?: string;
  hrefs: { admin?: string; client?: string; employee?: string };
  includeClient?: boolean;
  includeEmployee?: boolean;
  employeeIds?: string[];
  clientAccountIds?: string[];
};

async function resolveClientIds(siteId: string | null | undefined, explicit?: string[]): Promise<string[]> {
  if (explicit?.length) return [...new Set(explicit)];
  if (!siteId) return [];
  const clients = await clientsForSite(siteId);
  return [...new Set(clients.filter((c) => c.isActive).map((c) => c.id))];
}

export async function emitEvent(input: EmitEventInput): Promise<void> {
  try {
    const base = {
      siteId: input.siteId ?? null,
      type: input.type,
      stage: input.stage,
      title: input.title.slice(0, 200),
      body: input.body.slice(0, 500),
      severity: input.severity ?? "info",
      entityType: input.entityType,
      entityId: input.entityId,
      dedupeKey: input.dedupeKey,
      actorType: input.actorType ?? "system",
      actorId: input.actorId ?? null,
    } satisfies Omit<NotificationInput, "audienceType" | "audienceId" | "href">;

    const notifications: NotificationInput[] = [];
    if (input.hrefs.admin) {
      notifications.push({ ...base, audienceType: "admin", audienceId: null, href: input.hrefs.admin });
    }
    if (input.includeClient && input.hrefs.client) {
      const clientIds = await resolveClientIds(input.siteId, input.clientAccountIds);
      for (const clientId of clientIds) {
        notifications.push({ ...base, audienceType: "client", audienceId: clientId, href: input.hrefs.client });
      }
    }
    if (input.includeEmployee && input.hrefs.employee) {
      const employeeIds = [...new Set((input.employeeIds ?? []).filter(Boolean))];
      // Also include employees owning client accounts for this site.
      if (input.siteId) {
        const clients = await clientsForSite(input.siteId);
        for (const client of clients) if (client.employeeId) employeeIds.push(client.employeeId);
      }
      for (const employeeId of [...new Set(employeeIds)]) {
        notifications.push({ ...base, audienceType: "employee", audienceId: employeeId, href: input.hrefs.employee });
      }
    }

    await createNotifications(notifications);
  } catch (error) {
    console.error("notification emit failed", { type: input.type, entityType: input.entityType, entityId: input.entityId, error });
  }
}
