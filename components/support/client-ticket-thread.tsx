"use client";

import { useActionState } from "react";
import { replyToSupportTicketAction, updateClientSupportTicketStatusAction } from "@/app/client/(portal)/support/actions";
import { SUPPORT_STATUS_LABELS } from "@/lib/support/types";
import type { SupportActionState, SupportTicket } from "@/lib/support/types";

const initial: SupportActionState = { ok: false };

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

function authorLabel(message: SupportTicket["messages"][number]): string {
  if (message.authorType === "client") return "You";
  if (message.authorType === "admin") return "SPINUP Support";
  if (message.authorType === "employee") return "SPINUP Team";
  return "System";
}

export function ClientTicketThread({ ticket }: { ticket: SupportTicket }) {
  const [replyState, replyAction, replyPending] = useActionState(replyToSupportTicketAction, initial);
  const [statusState, statusAction, statusPending] = useActionState(updateClientSupportTicketStatusAction, initial);
  const messages = ticket.messages.filter((message) => !message.isInternal);

  return (
    <div className="client-launch-form">
      <section className="client-launch-section">
        <legend><span>#{ticket.id.slice(-6).toUpperCase()}</span>{ticket.subject}</legend>
        <p className="client-launch-section__type">
          {SUPPORT_STATUS_LABELS[ticket.status]} · {ticket.category} · {ticket.priority} priority · Updated {formatDate(ticket.updatedAt)}
        </p>
        <div style={{ display: "grid", gap: "0.75rem" }}>
          {messages.map((message) => (
            <article key={message.id} style={{ border: "1px solid #dbeafe", borderRadius: 12, padding: "0.9rem", background: message.authorType === "client" ? "#f7fdff" : "#fff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap", marginBottom: "0.35rem" }}>
                <strong style={{ color: "#164e63", fontSize: "0.84rem" }}>{authorLabel(message)}</strong>
                <span style={{ color: "#64748b", fontSize: "0.74rem" }}>{formatDate(message.createdAt)}</span>
              </div>
              <p style={{ margin: 0, whiteSpace: "pre-wrap", color: "#334155", fontSize: "0.86rem", lineHeight: 1.65 }}>{message.body}</p>
              {message.attachments?.length ? (
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.65rem" }}>
                  {message.attachments.map((file) => (
                    <a key={file.id} href={file.url} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", padding: "0.45rem 0.7rem", border: "1px solid #cfe3ea", borderRadius: 10, background: "#fff", color: "#0e7490", fontSize: "0.76rem", textDecoration: "none" }}>
                      📎 {file.name}
                    </a>
                  ))}
                </div>
              ) : null}
            </article>
          ))}
        </div>
      </section>

      <form action={replyAction} className="client-launch-section" encType="multipart/form-data">
        <legend><span>Reply</span>Send a message</legend>
        <input type="hidden" name="ticketId" value={ticket.id} />
        <label className="client-form-label" htmlFor="support-reply">Your reply</label>
        <textarea id="support-reply" name="message" className="client-form-input client-form-textarea" rows={6} minLength={0} maxLength={5000} placeholder="Add more details or reply to support..." disabled={ticket.status === "closed"} />
        <label className="client-form-label" htmlFor="support-reply-attachments">Attachments (optional)</label>
        <input id="support-reply-attachments" name="attachments" className="client-form-input" type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,application/pdf" disabled={ticket.status === "closed"} />
        <p className="client-workspace-hint">Screenshots or files (images/PDF, up to 5 files, 8 MB each).</p>
        {replyState.message ? <p className={`client-form-status ${replyState.ok ? "is-success" : "is-error"}`} role="status">{replyState.message}</p> : null}
        <div className="client-launch-form__footer">
          <button type="submit" className="client-welcome__continue" disabled={replyPending || ticket.status === "closed"}>
            {replyPending ? "Sending..." : "Send reply"}
          </button>
        </div>
        {ticket.status === "closed" ? <p className="client-workspace-hint">This ticket is closed. Reopen it if you need more help.</p> : null}
      </form>

      <form action={statusAction} className="client-launch-section">
        <legend><span>Status</span>Ticket actions</legend>
        <input type="hidden" name="ticketId" value={ticket.id} />
        <input type="hidden" name="action" value={ticket.status === "closed" ? "reopen" : "close"} />
        {statusState.message ? <p className={`client-form-status ${statusState.ok ? "is-success" : "is-error"}`} role="status">{statusState.message}</p> : null}
        <div className="client-launch-form__footer">
          <button type="submit" className="client-secondary-button" disabled={statusPending}>
            {statusPending ? "Saving..." : ticket.status === "closed" ? "Reopen ticket" : "Close ticket"}
          </button>
        </div>
      </form>
    </div>
  );
}
