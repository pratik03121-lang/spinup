"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/admin/auth";
import { sendSupportReplyToClientEmail } from "@/lib/client/email";
import { getSupportTicket, updateSupportTicket, appendSupportMessage } from "@/lib/support/store";
import { SUPPORT_CATEGORIES, SUPPORT_PRIORITIES, SUPPORT_STATUSES } from "@/lib/support/types";
import type { SupportActionState, SupportCategory, SupportPriority, SupportStatus } from "@/lib/support/types";
import { SITE_URL } from "@/lib/site";
import { recordAudit } from "@/lib/sites/audit-log";
import { emitEvent } from "@/lib/notifications/emit";
import { saveSupportAttachments } from "@/lib/support/attachments";

function text(data: FormData, key: string, max: number): string {
  const value = data.get(key);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function oneOf<T extends readonly string[]>(value: string, values: T): T[number] | undefined {
  return (values as readonly string[]).includes(value) ? (value as T[number]) : undefined;
}

function ticketNumber(id: string): string {
  return id.slice(-6).toUpperCase();
}

function revalidate(ticketId: string) {
  revalidatePath("/admin/support");
  revalidatePath(`/admin/support/${ticketId}`);
  revalidatePath("/employee/support");
  revalidatePath(`/employee/support/${ticketId}`);
  revalidatePath("/client/support");
  revalidatePath(`/client/support/${ticketId}`);
}

export async function replyToSupportTicketAdminAction(
  _previous: SupportActionState,
  data: FormData,
): Promise<SupportActionState> {
  await assertAdmin();
  const ticketId = text(data, "ticketId", 120);
  const body = text(data, "message", 5000);
  const isInternal = text(data, "isInternal", 10) === "on";
  const statusRaw = text(data, "status", 40);
  const nextStatus = oneOf(statusRaw, SUPPORT_STATUSES) as SupportStatus | undefined;
  if (!ticketId) return { ok: false, message: "Missing ticket." };
  let attachments: Awaited<ReturnType<typeof saveSupportAttachments>> = [];
  try {
    attachments = await saveSupportAttachments(data);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Attachment upload failed." };
  }
  if (body.length < 1 && attachments.length === 0) return { ok: false, message: "Enter a reply or attach a file." };

  const ticket = await getSupportTicket(ticketId);
  if (!ticket) return { ok: false, message: "Ticket not found." };

  const now = new Date().toISOString();
  await appendSupportMessage(ticketId, {
    id: `msg_${randomUUID()}`,
    ticketId,
    authorType: "admin",
    authorName: "SPINUP Support",
    body: body || "Attachment uploaded.",
    isInternal,
    attachments,
    createdAt: now,
  }, (current) => ({
    ...current,
    status: nextStatus ?? (isInternal ? current.status : "waiting_on_client"),
    closedAt: (nextStatus ?? (isInternal ? current.status : "waiting_on_client")) === "closed" ? now : null,
  }));

  if (!isInternal) {
    try {
      await sendSupportReplyToClientEmail({
        to: ticket.clientEmail,
        ticketId: `#${ticketNumber(ticketId)}`,
        siteName: ticket.siteName,
        subject: ticket.subject,
        reply: attachments.length ? `${body || "Attachment uploaded."}\n\nAttachments: ${attachments.length}` : (body || "Attachment uploaded."),
        portalUrl: `${SITE_URL}/client/support/${ticketId}`,
      });
    } catch {
      // Keep the saved reply.
    }
  }

  await recordAudit({
    actorType: "admin",
    actorId: "master-admin",
    action: isInternal ? "support.internal_note" : "support.reply",
    entityType: "support_ticket",
    entityId: ticketId,
    summary: `${isInternal ? "Internal note" : "Reply"} on support ticket #${ticketNumber(ticketId)}`,
  });

  if (!isInternal) {
    await emitEvent({
      type: "support.ticket.replied",
      stage: "staff_replied",
      siteId: ticket.siteId,
      entityType: "support_ticket",
      entityId: ticketId,
      title: "Support reply received",
      body: `${ticket.siteName}: ${ticket.subject}`,
      severity: "info",
      actorType: "admin",
      actorId: "master-admin",
      hrefs: { admin: `/admin/support/${ticketId}`, client: `/client/support/${ticketId}`, employee: `/employee/inbox` },
      includeClient: true,
      clientAccountIds: [ticket.clientAccountId],
      includeEmployee: true,
      employeeIds: ticket.assignedToEmployeeId ? [ticket.assignedToEmployeeId] : [],
    });
  }

  revalidate(ticketId);
  return { ok: true, message: isInternal ? "Internal note added." : "Reply sent to client." };
}

export async function updateSupportTicketAdminAction(
  _previous: SupportActionState,
  data: FormData,
): Promise<SupportActionState> {
  await assertAdmin();
  const ticketId = text(data, "ticketId", 120);
  const status = oneOf(text(data, "status", 40), SUPPORT_STATUSES) as SupportStatus | undefined;
  const priority = oneOf(text(data, "priority", 40), SUPPORT_PRIORITIES) as SupportPriority | undefined;
  const category = oneOf(text(data, "category", 40), SUPPORT_CATEGORIES) as SupportCategory | undefined;
  const assignedToEmployeeIdRaw = text(data, "assignedToEmployeeId", 120);
  const assignedToEmployeeId = assignedToEmployeeIdRaw === "__unassigned__" ? null : (assignedToEmployeeIdRaw || undefined);

  const ticket = await getSupportTicket(ticketId);
  if (!ticket) return { ok: false, message: "Ticket not found." };

  const now = new Date().toISOString();
  await updateSupportTicket(ticketId, (current) => ({
    ...current,
    status: status ?? current.status,
    priority: priority ?? current.priority,
    category: category ?? current.category,
    assignedToEmployeeId: assignedToEmployeeId === undefined ? current.assignedToEmployeeId : assignedToEmployeeId,
    closedAt: (status ?? current.status) === "closed" ? (current.closedAt ?? now) : null,
    updatedAt: now,
  }));

  await recordAudit({
    actorType: "admin",
    actorId: "master-admin",
    action: "support.update",
    entityType: "support_ticket",
    entityId: ticketId,
    summary: `Updated support ticket #${ticketNumber(ticketId)} (${status ?? ticket.status})`,
  });

  if (status && status !== ticket.status) {
    const type =
      status === "resolved" ? "support.ticket.resolved"
      : status === "closed" ? "support.ticket.closed"
      : status === "waiting_on_client" ? "support.ticket.waiting_on_client"
      : "support.ticket.updated";
    await emitEvent({
      type,
      stage: status,
      siteId: ticket.siteId,
      entityType: "support_ticket",
      entityId: ticketId,
      title: `Support ticket ${status.replace(/_/g, " ")}`,
      body: `${ticket.siteName}: ${ticket.subject}`,
      severity: status === "resolved" ? "success" : status === "closed" ? "info" : "warning",
      actorType: "admin",
      actorId: "master-admin",
      hrefs: { admin: `/admin/support/${ticketId}`, client: `/client/support/${ticketId}`, employee: `/employee/inbox` },
      includeClient: true,
      clientAccountIds: [ticket.clientAccountId],
      includeEmployee: true,
      employeeIds: (assignedToEmployeeId ?? ticket.assignedToEmployeeId) ? [String(assignedToEmployeeId ?? ticket.assignedToEmployeeId)] : [],
    });
  }
  if (assignedToEmployeeId !== undefined && assignedToEmployeeId !== ticket.assignedToEmployeeId && assignedToEmployeeId) {
    await emitEvent({
      type: "support.ticket.assigned",
      stage: "assigned",
      siteId: ticket.siteId,
      entityType: "support_ticket",
      entityId: ticketId,
      title: "Support ticket assigned",
      body: `${ticket.siteName}: ${ticket.subject}`,
      severity: "info",
      actorType: "admin",
      actorId: "master-admin",
      hrefs: { admin: `/admin/support/${ticketId}`, client: `/client/support/${ticketId}`, employee: `/employee/inbox` },
      includeEmployee: true,
      employeeIds: [assignedToEmployeeId],
    });
  }

  revalidate(ticketId);
  return { ok: true, message: "Ticket updated." };
}
