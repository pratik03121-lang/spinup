import "server-only";

import { getClientSession } from "@/lib/client/auth";
import { isAdminAuthenticated } from "@/lib/admin/auth";
import { getEmployeeSession } from "@/lib/employee/auth";
import { countUnreadNotifications, listNotifications, markAllNotificationsRead, markNotificationRead } from "./store";
import type { Notification } from "./types";

export type NotificationScope = "admin" | "client" | "employee";

type Audience = { audienceType: Notification["audienceType"]; audienceId: string | null };

export async function resolveAudience(scope: NotificationScope): Promise<Audience | null> {
  if (scope === "admin") {
    return (await isAdminAuthenticated()) ? { audienceType: "admin", audienceId: null } : null;
  }
  if (scope === "client") {
    const session = await getClientSession();
    return session ? { audienceType: "client", audienceId: session.id } : null;
  }
  const session = await getEmployeeSession();
  return session ? { audienceType: "employee", audienceId: session.id } : null;
}

export async function getNotificationSummary(scope: NotificationScope) {
  const audience = await resolveAudience(scope);
  if (!audience) return { unread: 0, notifications: [] as Notification[] };
  const [unread, notifications] = await Promise.all([
    countUnreadNotifications(audience),
    listNotifications({ ...audience, limit: 8 }),
  ]);
  return { unread, notifications };
}

export async function markReadForScope(scope: NotificationScope, id: string) {
  const audience = await resolveAudience(scope);
  if (!audience) return;
  await markNotificationRead({ ...audience, id });
}

export async function markAllReadForScope(scope: NotificationScope) {
  const audience = await resolveAudience(scope);
  if (!audience) return;
  await markAllNotificationsRead(audience);
}
