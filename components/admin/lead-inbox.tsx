"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { removeLeadAction, updateLeadAction } from "@/app/admin/actions";
import { markClientLeadReadAction } from "@/app/client/actions";
import { updateEmployeeLeadAction } from "@/app/employee/inbox-actions";
import { LEAD_STATUSES, type Lead, type LeadKind, type LeadStatus } from "@/lib/sites/forms";
import { ConfirmSubmit } from "./confirm-submit";

export type LeadInboxMode = "admin" | "client" | "employee";

const STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New", read: "Read", contacted: "Contacted", archived: "Archived", spam: "Spam",
};

function csvCell(value: string): string {
  const safe = /^\s*[=+@-]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

function downloadCsv(rows: Lead[], kind: LeadKind, mode: LeadInboxMode) {
  const internal = mode !== "client";
  const columns: { key: keyof Lead; label: string }[] = kind === "contact"
    ? [
        { key: "createdAt", label: "Date (UTC)" }, { key: "status", label: "Status" },
        { key: "page", label: "Page" }, { key: "name", label: "Name" }, { key: "email", label: "Email" },
        { key: "phone", label: "Phone" }, { key: "service", label: "Service" },
        { key: "preferredDate", label: "Preferred date" }, { key: "preferredTime", label: "Preferred time" },
        { key: "message", label: "Message" },
        ...(internal ? [{ key: "assigneeEmployeeId", label: "Assignee" } as { key: keyof Lead; label: string }] : []),
      ]
    : [
        { key: "createdAt", label: "Date (UTC)" }, { key: "status", label: "Status" },
        { key: "page", label: "Page" }, { key: "email", label: "Email" }, { key: "consent", label: "Consent" },
      ];
  const csv = [
    columns.map((c) => csvCell(c.label)).join(","),
    ...rows.map((row) => columns.map((c) => csvCell(String(row[c.key] ?? ""))).join(",")),
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  a.download = `inbox-${kind}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/**
 * Shared inbox/pipeline view. Callers pass only the leads the signed-in
 * role may see (client: own site with internal fields already stripped).
 */
export function LeadInbox({
  siteId, leads, mode, timezone, employees = [], currentEmployee,
}: {
  siteId: string;
  leads: Lead[];
  mode: LeadInboxMode;
  timezone?: string;
  employees?: { id: string; label: string }[];
  currentEmployee?: { id: string; label: string };
}) {
  const [kind, setKind] = useState<LeadKind>("contact");
  const [status, setStatus] = useState<LeadStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const router = useRouter();
  const internal = mode !== "client";
  const q = query.trim().toLowerCase();
  const rows = leads.filter((lead) =>
    lead.kind === kind &&
    (status === "all" || lead.status === status) &&
    (!q || [lead.name, lead.email, lead.phone, lead.message, lead.service].some((v) => v?.toLowerCase().includes(q))));
  const updateAction = mode === "employee" ? updateEmployeeLeadAction : updateLeadAction;
  const assigneeOptions = mode === "employee"
    ? (currentEmployee ? [{ id: "", label: "Unassigned" }, currentEmployee] : [{ id: "", label: "Unassigned" }])
    : [{ id: "", label: "Unassigned" }, ...employees];

  return (
    <div className="lead-inbox">
      <div className="lead-inbox__toolbar">
        <div>
          {(["contact", "subscribe"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={k === kind}
              className={`lead-button${k === kind ? " lead-button--active" : ""}`}
              onClick={() => setKind(k)}>
              {k === "contact" ? "Messages" : "Subscribers"} ({leads.filter((e) => e.kind === k).length})
            </button>
          ))}
        </div>
        <label>
          Status{" "}
          <select className="lead-input" value={status} onChange={(e) => setStatus(e.target.value as LeadStatus | "all")}>
            <option value="all">All statuses</option>
            {LEAD_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
        </label>
        <label>
          Search{" "}
          <input className="lead-input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, email, phone, service…" />
        </label>
        <button type="button" className="lead-button" onClick={() => router.refresh()}>Refresh</button>
        <button type="button" className="lead-button" disabled={!rows.length} onClick={() => downloadCsv(rows, kind, mode)}>Export CSV</button>
      </div>
      {!rows.length && <p>No entries match.</p>}
      {rows.map((lead) => {
        const leadStatus = lead.status ?? "new";
        const date = (lead.createdAt ?? lead.created).replace("T", " ").slice(0, 16);
        const isOpen = expanded === lead.id;
        return (
          <article key={lead.id} className="lead-row">
            <div className="lead-row__main">
              <span className={`lead-badge lead-badge--${leadStatus}`}>{STATUS_LABELS[leadStatus]}</span>
              <small>{date} UTC · {lead.sourcePage ?? lead.page}</small>
              <strong>
                {lead.name ? `${lead.name} ` : ""}<a href={`mailto:${lead.email}`}>{lead.email}</a>
                {lead.phone ? ` · ${lead.phone}` : ""}
                {lead.service ? ` · ${lead.service}` : ""}
              </strong>
              <p>{lead.message ?? lead.consent}</p>
              <button type="button" className="lead-button" aria-expanded={isOpen} onClick={() => setExpanded(isOpen ? null : lead.id)}>
                {isOpen ? "Hide details" : "Details"}
              </button>
            </div>
            {isOpen && (
              <div className="lead-detail">
                <dl>
                  {lead.preferredDate && <><dt>Preferred</dt><dd>{lead.preferredDate}{lead.preferredTime ? ` at ${lead.preferredTime}` : ""}{timezone ? ` (${timezone})` : ""}</dd></>}
                  {internal && lead.assigneeEmployeeId && <><dt>Assignee</dt><dd>{employees.find((e) => e.id === lead.assigneeEmployeeId)?.label ?? lead.assigneeEmployeeId}</dd></>}
                  {internal && lead.meta?.referrer && <><dt>Referrer</dt><dd>{lead.meta.referrer}</dd></>}
                  {internal && lead.meta?.userAgent && <><dt>User agent</dt><dd>{lead.meta.userAgent}</dd></>}
                </dl>
                {internal && (lead.notes?.length ?? 0) > 0 && (
                  <>
                    <h4>Notes</h4>
                    <ul>
                      {lead.notes!.map((note, i) => (
                        <li key={i}><small>{note.at.replace("T", " ").slice(0, 16)} UTC · {note.by}</small><br />{note.text}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
            {mode === "client" ? (
              <form action={markClientLeadReadAction} className="lead-actions">
                <input type="hidden" name="siteId" value={siteId} />
                <input type="hidden" name="entry" value={lead.id} />
                <button type="submit" className="lead-button" disabled={leadStatus !== "new"}>Mark read</button>
              </form>
            ) : (
              <form action={updateAction} className="lead-actions">
                <input type="hidden" name="siteId" value={siteId} />
                <input type="hidden" name="entry" value={lead.id} />
                <label>Status{" "}
                  <select className="lead-input" name="status" defaultValue={leadStatus}>
                    {LEAD_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                  </select>
                </label>
                <label>Assignee{" "}
                  <select className="lead-input" name="assigneeEmployeeId" defaultValue={lead.assigneeEmployeeId ?? ""}>
                    {assigneeOptions.map((option) => <option key={option.id || "none"} value={option.id}>{option.label}</option>)}
                  </select>
                </label>
                <label>Add note{" "}
                  <input className="lead-input" name="note" maxLength={1000} placeholder="Internal note (optional)" />
                </label>
                <button type="submit" className="lead-button">Save</button>
              </form>
            )}
            {mode === "admin" && (
              <form action={removeLeadAction}>
                <input type="hidden" name="siteId" value={siteId} />
                <input type="hidden" name="entry" value={lead.id} />
                <ConfirmSubmit className="lead-button lead-button--danger" message="Permanently remove this entry?">
                  {kind === "contact" ? "Delete message" : "Remove subscriber"}
                </ConfirmSubmit>
              </form>
            )}
          </article>
        );
      })}
    </div>
  );
}
