export type NotificationAudience = "admin" | "client" | "employee";
export type NotificationSeverity = "info" | "success" | "warning" | "error";

export type NotificationEntityType =
  | "site"
  | "lead"
  | "support_ticket"
  | "addon_request"
  | "chat"
  | "booking"
  | "deployment"
  | "domain"
  | "crm"
  | "export"
  | "seo";

export type Notification = {
  id: string;
  audienceType: NotificationAudience;
  audienceId: string | null;
  siteId: string | null;
  type: string;
  stage: string;
  title: string;
  body: string;
  severity: NotificationSeverity;
  entityType: NotificationEntityType;
  entityId: string;
  href: string;
  dedupeKey?: string;
  readAt: string | null;
  createdAt: string;
  actorType: "system" | "admin" | "client" | "employee";
  actorId: string | null;
};

export type NotificationInput = Omit<Notification, "id" | "createdAt" | "readAt"> & {
  id?: string;
  createdAt?: string;
  readAt?: string | null;
};
