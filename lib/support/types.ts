export const SUPPORT_CATEGORIES = ["design", "content", "domain", "seo", "bug", "billing", "access", "other"] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const SUPPORT_PRIORITIES = ["low", "normal", "urgent"] as const;
export type SupportPriority = (typeof SUPPORT_PRIORITIES)[number];

export const SUPPORT_STATUSES = ["open", "in_progress", "waiting_on_client", "resolved", "closed"] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];

export const SUPPORT_SOURCES = ["ticket_form", "live_chat"] as const;
export type SupportSource = (typeof SUPPORT_SOURCES)[number];

export const SUPPORT_AUTHOR_TYPES = ["client", "admin", "employee", "system"] as const;
export type SupportAuthorType = (typeof SUPPORT_AUTHOR_TYPES)[number];

export type SupportAttachment = {
  id: string;
  name: string;
  url: string;
  contentType: string;
  size: number;
};

export type SupportMessage = {
  id: string;
  ticketId: string;
  authorType: SupportAuthorType;
  authorId?: string;
  authorName?: string;
  body: string;
  isInternal: boolean;
  attachments?: SupportAttachment[];
  createdAt: string;
};

export type SupportTicket = {
  id: string;
  siteId: string;
  siteName: string;
  clientAccountId: string;
  clientEmail: string;
  subject: string;
  category: SupportCategory;
  priority: SupportPriority;
  status: SupportStatus;
  source: SupportSource;
  assignedToEmployeeId: string | null;
  createdAt: string;
  updatedAt: string;
  lastReplyAt: string;
  closedAt: string | null;
  messages: SupportMessage[];
};

export type SupportActionState = {
  ok: boolean;
  message?: string;
  ticketId?: string;
};

export const SUPPORT_CATEGORY_LABELS: Record<SupportCategory, string> = {
  design: "Design",
  content: "Content",
  domain: "Domain",
  seo: "SEO",
  bug: "Bug",
  billing: "Billing",
  access: "Access",
  other: "Other",
};

export const SUPPORT_PRIORITY_LABELS: Record<SupportPriority, string> = {
  low: "Low",
  normal: "Normal",
  urgent: "Urgent",
};

export const SUPPORT_STATUS_LABELS: Record<SupportStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  waiting_on_client: "Waiting on client",
  resolved: "Resolved",
  closed: "Closed",
};
