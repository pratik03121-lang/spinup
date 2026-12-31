"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireClient } from "@/lib/client/auth";
import { getClientAccount } from "@/lib/client/store";
import { sendSupportClientReplyEmail, sendSupportTicketCreatedEmail } from "@/lib/client/email";
import { getSite } from "@/lib/sites/store";
import { appendSupportMessage, createSupportTicket, getSupportTicket } from "@/lib/support/store";
import { SUPPORT_CATEGORIES, SUPPORT_PRIORITIES } from "@/lib/support/types";
import type { SupportActionState, SupportCategory, SupportPriority } from "@/lib/support/types";
import { SITE_URL } from "@/lib/site";
import { emitEvent } from "@/lib/notifications/emit";
import { saveSupportAttachments } from "@/lib/support/attachments";

function text(data: FormData, key: string, max: number): string {
  const value = data.get(key);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function isCategory(value: string): value is SupportCategory {
  return (SUPPORT_CATEGORIES as readonly string[]).includes(value);
}

function isPriority(value: string): value is SupportPriority {
  return (SUPPORT_PRIORITIES as readonly string[]).includes(value);
}

function ticketNumber(id: string): string {
  return id.slice(-6).toUpperCase();
}

export async function createSupportTicketAction(
  _previous: SupportActionState,
  data: FormData,
): Promise<SupportActionState> {
  const session = await requireClient();
  const account = await getClientAccount(session.id);
  const site = await getSite(session.siteId);
  if (!account || !site) return { ok: false, message: "Your account or site could not be found." };

  const subject = text(data, "subject", 160);
  const description = text(data, "message", 5000);
  const categoryRaw = text(data, "category", 40);
  const priorityRaw = text(data, "priority", 20) || "normal";
  const category: SupportCategory = isCategory(categoryRaw) ? categoryRaw : "other";
  const priority: SupportPriority = isPriority(priorityRaw) ? priorityRaw : "normal";

  if (subject.length < 3) return { ok: false, message: "Please enter a subject (at least 3 characters)." };
  let attachments: Awaited<ReturnType<typeof saveSupportAttachments>> = [];
  try {
    attachments = await saveSupportAttachments(data);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Attachment upload failed." };
  }
  if (description.length < 10 && attachments.length === 0) return { ok: false, message: "Please describe the issue (at least 10 characters) or attach a screenshot/file." };
  if (/password|card number|cvv|bank account/i.test(`${subject}\n${description}`)) {
    return { ok: false, message: "Do not share passwords or payment card details in support tickets." };
  }
  const messageBody = description.length > 0 ? description : "Attachment uploaded.";

  const now = new Date().toISOString();
  const id = `sup_${randomUUID()}`;
  const messageId = `msg_${randomUUID()}`;
  const ticket = {
    id,
    siteId: site.id,
    siteName: site.business.name,
    clientAccountId: account.id,
    clientEmail: account.email,
    subject,
    category,
    priority,
    status: "open" as const,
    source: "ticket_form" as const,
    assignedToEmployeeId: null,
    createdAt: now,
    updatedAt: now,
    lastReplyAt: now,
    closedAt: null,
    messages: [
      {
        id: messageId,
        ticketId: id,
        authorType: "client" as const,
        authorId: account.id,
        authorName: account.email,
        body: messageBody,
        isInternal: false,
        attachments,
        createdAt: now,
      },
    ],
  };

  await createSupportTicket(ticket);
  try {
    await sendSupportTicketCreatedEmail({
      ticketId: `#${ticketNumber(id)}`,
      siteName: site.business.name,
      subject,
      category,
      priority,
      clientEmail: account.email,
      message: attachments.length ? `${messageBody}\n\nAttachments: ${attachments.length}` : messageBody,
      adminUrl: `${SITE_URL}/admin/support/${id}`,
    });
  } catch {
    // Ticket creation should not fail because notification email is unavailable.
  }

  await emitEvent({
    type: "support.ticket.created",
    stage: "created",
    siteId: site.id,
    entityType: "support_ticket",
    entityId: id,
    title: "New support ticket",
    body: `${site.business.name}: ${subject}`,
    severity: "info",
    actorType: "client",
    actorId: account.id,
    hrefs: { admin: `/admin/support/${id}`, client: `/client/support/${id}`, employee: `/employee/inbox` },
    includeClient: true,
    clientAccountIds: [account.id],
    includeEmployee: true,
  });

  revalidatePath("/client/support");
  revalidatePath("/admin/support");
  revalidatePath("/employee/support");
  return { ok: true, message: `Ticket #${ticketNumber(id)} created. We usually reply within 1 business day.`, ticketId: id };
}

export async function replyToSupportTicketAction(
  _previous: SupportActionState,
  data: FormData,
): Promise<SupportActionState> {
  const session = await requireClient();
  const account = await getClientAccount(session.id);
  if (!account) return { ok: false, message: "Your account could not be found." };

  const ticketId = text(data, "ticketId", 120);
  const body = text(data, "message", 5000);
  if (!ticketId) return { ok: false, message: "Missing ticket." };
  let attachments: Awaited<ReturnType<typeof saveSupportAttachments>> = [];
  try {
    attachments = await saveSupportAttachments(data);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Attachment upload failed." };
  }
  if (body.length < 1 && attachments.length === 0) return { ok: false, message: "Please enter a reply or attach a file." };
  if (body.length > 5000) return { ok: false, message: "Reply is too long." };

  const ticket = await getSupportTicket(ticketId);
  if (!ticket || ticket.clientAccountId !== account.id || ticket.siteId !== session.siteId) {
    return { ok: false, message: "Ticket not found." };
  }
  if (ticket.status === "closed") {
    return { ok: false, message: "This ticket is closed. Create a new ticket if you need more help." };
  }

  const now = new Date().toISOString();
  await appendSupportMessage(ticketId, {
    id: `msg_${randomUUID()}`,
    ticketId,
    authorType: "client",
    authorId: account.id,
    authorName: account.email,
    body: body || "Attachment uploaded.",
    isInternal: false,
    attachments,
    createdAt: now,
  }, (current) => ({
    ...current,
    status: current.status === "waiting_on_client" || current.status === "resolved" ? "open" : current.status,
    closedAt: null,
  }));

  try {
    await sendSupportClientReplyEmail({
      ticketId: `#${ticketNumber(ticketId)}`,
      siteName: ticket.siteName,
      subject: ticket.subject,
      clientEmail: account.email,
      reply: attachments.length ? `${body || "Attachment uploaded."}\n\nAttachments: ${attachments.length}` : body,
      adminUrl: `${SITE_URL}/admin/support/${ticketId}`,
    });
  } catch {
    // Do not block reply.
  }

  await emitEvent({
    type: "support.ticket.replied",
    stage: "client_replied",
    siteId: ticket.siteId,
    entityType: "support_ticket",
    entityId: ticketId,
    title: "Client replied to support ticket",
    body: `${ticket.siteName}: ${ticket.subject}`,
    severity: "info",
    actorType: "client",
    actorId: account.id,
    hrefs: { admin: `/admin/support/${ticketId}`, client: `/client/support/${ticketId}`, employee: `/employee/inbox` },
    includeClient: false,
    includeEmployee: true,
    employeeIds: ticket.assignedToEmployeeId ? [ticket.assignedToEmployeeId] : [],
  });

  revalidatePath("/client/support");
  revalidatePath(`/client/support/${ticketId}`);
  revalidatePath("/admin/support");
  revalidatePath(`/admin/support/${ticketId}`);
  return { ok: true, message: "Reply sent." };
}

export async function updateClientSupportTicketStatusAction(
  _previous: SupportActionState,
  data: FormData,
): Promise<SupportActionState> {
  const session = await requireClient();
  const ticketId = text(data, "ticketId", 120);
  const action = text(data, "action", 40);
  const ticket = await getSupportTicket(ticketId);
  if (!ticket || ticket.clientAccountId !== session.id || ticket.siteId !== session.siteId) {
    return { ok: false, message: "Ticket not found." };
  }
  if (action !== "close" && action !== "reopen") return { ok: false, message: "Invalid action." };

  const now = new Date().toISOString();
  await appendSupportMessage(ticketId, {
    id: `msg_${randomUUID()}`,
    ticketId,
    authorType: "system",
    authorName: "System",
    body: action === "close" ? "Client closed this ticket." : "Client reopened this ticket.",
    isInternal: false,
    createdAt: now,
  }, (current) => ({
    ...current,
    status: action === "close" ? "closed" : "open",
    closedAt: action === "close" ? now : null,
  }));

  await emitEvent({
    type: action === "close" ? "support.ticket.closed" : "support.ticket.created",
    stage: action === "close" ? "closed" : "reopened",
    siteId: ticket.siteId,
    entityType: "support_ticket",
    entityId: ticketId,
    title: action === "close" ? "Support ticket closed" : "Support ticket reopened",
    body: `${ticket.siteName}: ${ticket.subject}`,
    severity: action === "close" ? "success" : "warning",
    actorType: "client",
    actorId: session.id,
    hrefs: { admin: `/admin/support/${ticketId}`, client: `/client/support/${ticketId}`, employee: `/employee/inbox` },
    includeClient: false,
    includeEmployee: true,
    employeeIds: ticket.assignedToEmployeeId ? [ticket.assignedToEmployeeId] : [],
  });

  revalidatePath("/client/support");
  revalidatePath(`/client/support/${ticketId}`);
  revalidatePath("/admin/support");
  revalidatePath(`/admin/support/${ticketId}`);
  return { ok: true, message: action === "close" ? "Ticket closed." : "Ticket reopened." };
}
