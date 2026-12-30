"use client";

import { useActionState } from "react";
import { saveFormsAction } from "@/app/admin/actions";
import { formKeys, type FormSettings, type Lead } from "@/lib/sites/forms";
import { AdminField, FormStatus, SubmitButton } from "./fields";
import { LeadInbox } from "./lead-inbox";

export function SiteInbox({ id, settings, leads, timezone, employees = [] }: {
  id: string; settings: FormSettings; leads: Lead[]; timezone?: string;
  employees?: { id: string; label: string }[];
}) {
  const [state, action] = useActionState(saveFormsAction, { ok: false });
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
          <AdminField label="Notify new leads by email (blank = business email)" wide>
            <input name="notifyEmail" type="email" className="admin-input" defaultValue={settings.notifyEmail} placeholder="leads@venue.com" />
          </AdminField>
          <AdminField label="Lead webhook URL (optional, HTTPS)" wide>
            <input name="webhookUrl" type="url" className="admin-input" defaultValue={settings.webhookUrl} placeholder="https://…" />
          </AdminField>
        </div>
      </details>
      <FormStatus state={state} />
      <SubmitButton>Save form settings</SubmitButton>
    </form>
    <section className="admin-form__section">
      <div className="admin-form__head"><h2>Inbox &amp; inquiries</h2></div>
      <LeadInbox siteId={id} leads={leads} mode="admin" timezone={timezone} employees={employees} />
    </section>
  </div>;
}
