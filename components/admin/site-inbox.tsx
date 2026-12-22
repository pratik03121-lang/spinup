"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { removeLeadAction, saveFormsAction } from "@/app/admin/actions";
import { formKeys, type FormSettings, type Lead, type LeadKind } from "@/lib/sites/forms";
import { AdminField, FormStatus, SubmitButton } from "./fields";
import { ConfirmSubmit } from "./confirm-submit";

function download(rows: Lead[], kind: LeadKind) {
  const columns: (keyof Lead)[] = kind === "contact"
    ? ["created", "page", "name", "email", "phone", "message"] : ["created", "page", "email", "consent"];
  const csv = [columns.join(","), ...rows.map(row => columns.map(key => {
    const value = row[key] ?? "";
    const safe = /^\s*[=+@-]/.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
  }).join(","))].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  a.download = `${kind}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function SiteInbox({ id, settings, leads }: { id: string; settings: FormSettings; leads: Lead[] }) {
  const [state, action] = useActionState(saveFormsAction, { ok: false });
  const [kind, setKind] = useState<LeadKind>("contact");
  const router = useRouter();
  const rows = leads.filter(e => e.kind === kind);
  return <div className="admin-form">
    <form action={action} className="admin-form__section">
      <input type="hidden" name="siteId" value={id} />
      <div className="admin-form__head"><h2>Forms on every page</h2></div>
      <p className="admin-hint">Published sites collect entries here. Previews are for testing only. Export subscribers to your mailing service to send campaigns.</p>
      <div className="admin-actions">
        {(["contact", "subscribe", "phone"] as const).map(key => <label className="admin-check" key={key}>
          <input type="checkbox" name={key} defaultChecked={settings[key]} />
          {{ contact: "Contact form", subscribe: "Newsletter signup", phone: "Optional phone field" }[key]}
        </label>)}
      </div>
      <details className="seo-details">
        <summary>Headings, labels, consent and confirmation messages</summary>
        <div className="admin-form__grid">
          {formKeys.map(key => <AdminField key={key} label={key.replace(/[A-Z]/g, c => ` ${c.toLowerCase()}`).replace(/^./, c => c.toUpperCase())}>
            <input name={key} className="admin-input" defaultValue={settings[key]} maxLength={300} required />
          </AdminField>)}
          <AdminField label="Privacy policy URL" wide>
            <input name="privacyUrl" type="url" className="admin-input" defaultValue={settings.privacyUrl} />
          </AdminField>
        </div>
      </details>
      <FormStatus state={state} />
      <SubmitButton>Save form settings</SubmitButton>
    </form>
    <section className="admin-form__section">
      <div className="admin-form__head"><h2>Inbox</h2>
        <div className="admin-actions">
          <button className="admin-button" onClick={() => router.refresh()}>Refresh</button>
          <button className="admin-button" disabled={!rows.length} onClick={() => download(rows, kind)}>Export CSV</button>
        </div>
      </div>
      <div className="admin-actions">
        {(["contact", "subscribe"] as const).map(k => <button key={k} aria-pressed={k === kind} onClick={() => setKind(k)}
          className={`admin-button${k === kind ? " admin-button--primary" : ""}`}>
          {k === "contact" ? "Messages" : "Subscribers"} ({leads.filter(e => e.kind === k).length})
        </button>)}
      </div>
      {!rows.length && <p>No entries yet.</p>}
      {rows.map(lead => <article key={lead.id} className="seo-snippet">
        <small>{lead.created.replace("T", " ").slice(0, 16)} UTC · {lead.page}</small>
        <strong>{lead.name} <a href={`mailto:${lead.email}`}>{lead.email}</a> {lead.phone}</strong>
        <p style={{ whiteSpace: "pre-wrap" }}>{lead.message ?? lead.consent}</p>
        <form action={removeLeadAction}>
          <input type="hidden" name="siteId" value={id} /><input type="hidden" name="entry" value={lead.id} />
          <ConfirmSubmit className="admin-button admin-button--small admin-button--danger" message="Permanently remove this entry?">
            {kind === "contact" ? "Delete message" : "Remove subscriber"}
          </ConfirmSubmit>
        </form>
      </article>)}
    </section>
  </div>;
}
