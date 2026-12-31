"use client";

import { useActionState } from "react";
import { replyToSupportTicketAdminAction, updateSupportTicketAdminAction } from "@/app/admin/support-actions";
import { SUPPORT_CATEGORY_LABELS, SUPPORT_PRIORITY_LABELS, SUPPORT_STATUS_LABELS } from "@/lib/support/types";
import type { SupportActionState, SupportTicket } from "@/lib/support/types";

const initial: SupportActionState = { ok: false };

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

export function AdminSupportTicket({
  ticket,
  employees,
}: {
  ticket: SupportTicket;
  employees: { id: string; label: string }[];
}) {
  const [replyState, replyAction, replyPending] = useActionState(replyToSupportTicketAdminAction, initial);
  const [updateState, updateAction, updatePending] = useActionState(updateSupportTicketAdminAction, initial);

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      <section className="admin-panel">
        <h2>Ticket details</h2>
        <form action={updateAction} className="admin-form-grid">
          <input type="hidden" name="ticketId" value={ticket.id} />
          <label>Status
            <select name="status" className="admin-input" defaultValue={ticket.status}>
              {Object.entries(SUPPORT_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>Priority
            <select name="priority" className="admin-input" defaultValue={ticket.priority}>
              {Object.entries(SUPPORT_PRIORITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>Category
            <select name="category" className="admin-input" defaultValue={ticket.category}>
              {Object.entries(SUPPORT_CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>Assignee
            <select name="assignedToEmployeeId" className="admin-input" defaultValue={ticket.assignedToEmployeeId ?? "__unassigned__"}>
              <option value="__unassigned__">Unassigned</option>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.label}</option>)}
            </select>
          </label>
          <div className="admin-actions">
            <button type="submit" className="admin-button admin-button--primary" disabled={updatePending}>{updatePending ? "Saving..." : "Update ticket"}</button>
          </div>
          {updateState.message ? <p role="status">{updateState.message}</p> : null}
        </form>
      </section>

      <section className="admin-panel">
        <h2>Conversation</h2>
        <div style={{ display: "grid", gap: "0.75rem" }}>
          {ticket.messages.map((message) => (
            <article key={message.id} style={{ border: "1px solid #dbe4ee", borderRadius: 10, padding: "0.9rem", background: message.isInternal ? "#fffaf0" : message.authorType === "client" ? "#f8fbff" : "#fff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}>
                <strong>{message.authorName || message.authorType}{message.isInternal ? " (internal note)" : ""}</strong>
                <span style={{ color: "#64748b", fontSize: "0.85rem" }}>{formatDate(message.createdAt)}</span>
              </div>
              <p style={{ whiteSpace: "pre-wrap", margin: "0.5rem 0 0" }}>{message.body}</p>
              {message.attachments?.length ? (
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.65rem" }}>
                  {message.attachments.map((file) => (
                    <a key={file.id} href={file.url} target="_blank" rel="noreferrer" className="admin-button" style={{ textDecoration: "none" }}>
                      Attachment: {file.name}
                    </a>
                  ))}
                </div>
              ) : null}
            </article>
          ))}
        </div>
      </section>

      <section className="admin-panel">
        <h2>Reply</h2>
        <form action={replyAction} className="admin-form-grid" encType="multipart/form-data">
          <input type="hidden" name="ticketId" value={ticket.id} />
          <label>Status after reply
            <select name="status" className="admin-input" defaultValue="waiting_on_client">
              {Object.entries(SUPPORT_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label style={{ gridColumn: "1 / -1" }}>Message
            <textarea name="message" className="admin-input" rows={7} minLength={0} maxLength={5000} placeholder="Reply to the client, or add an internal note..." />
          </label>
          <label style={{ gridColumn: "1 / -1" }}>Attachments (optional)
            <input name="attachments" className="admin-input" type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,application/pdf" />
            <span style={{ display: "block", color: "#64748b", fontSize: "0.82rem", marginTop: "0.35rem" }}>Images/PDF, up to 5 files, 8 MB each.</span>
          </label>
          <label style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <input type="checkbox" name="isInternal" /> Internal note (staff only, not emailed)
          </label>
          <div className="admin-actions">
            <button type="submit" className="admin-button admin-button--primary" disabled={replyPending}>{replyPending ? "Sending..." : "Send reply / note"}</button>
          </div>
          {replyState.message ? <p role="status">{replyState.message}</p> : null}
        </form>
      </section>
    </div>
  );
}
