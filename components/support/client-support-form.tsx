"use client";

import { useActionState } from "react";
import { createSupportTicketAction } from "@/app/client/(portal)/support/actions";
import { SUPPORT_CATEGORY_LABELS, SUPPORT_PRIORITY_LABELS } from "@/lib/support/types";
import type { SupportActionState } from "@/lib/support/types";

const initial: SupportActionState = { ok: false };

export function ClientSupportForm({ siteName }: { siteName: string }) {
  const [state, action, pending] = useActionState(createSupportTicketAction, initial);

  return (
    <form action={action} className="client-launch-form" aria-describedby="support-form-status" encType="multipart/form-data">
      <fieldset className="client-launch-section">
        <legend><span>New</span>Support request</legend>
        <p className="client-launch-section__type">Project: {siteName}. We usually reply within 1 business day. Do not share passwords or payment card details.</p>

        <label className="client-form-label" htmlFor="support-category">Category</label>
        <select id="support-category" name="category" className="client-form-input" defaultValue="content">
          {Object.entries(SUPPORT_CATEGORY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>

        <label className="client-form-label" htmlFor="support-priority">Priority</label>
        <select id="support-priority" name="priority" className="client-form-input" defaultValue="normal">
          {Object.entries(SUPPORT_PRIORITY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>

        <label className="client-form-label" htmlFor="support-subject">Subject</label>
        <input id="support-subject" name="subject" className="client-form-input" required minLength={3} maxLength={160} placeholder="What do you need help with?" />

        <label className="client-form-label" htmlFor="support-message">Description</label>
        <textarea id="support-message" name="message" className="client-form-input client-form-textarea" minLength={0} maxLength={5000} rows={7} placeholder="Describe the issue or request. Include page links or steps if relevant." />

        <label className="client-form-label" htmlFor="support-attachments">Attachments (optional)</label>
        <input id="support-attachments" name="attachments" className="client-form-input" type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,application/pdf" />
        <p className="client-workspace-hint">You can attach screenshots or files (images/PDF, up to 5 files, 8 MB each).</p>

        {state.message ? (
          <p id="support-form-status" className={`client-form-status ${state.ok ? "is-success" : "is-error"}`} role="status">
            {state.message}
          </p>
        ) : <div id="support-form-status" />}

        <div className="client-launch-form__footer">
          <button type="submit" className="client-welcome__continue" disabled={pending}>
            {pending ? "Sending..." : "Create support ticket"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
