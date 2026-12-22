"use client";

import { useActionState } from "react";
import { createClientAction, updateClientAction } from "@/app/admin/client-actions";
import type { ActionState } from "@/app/admin/actions";
import type { Site } from "@/lib/sites/types";
import type { ClientAccountView } from "@/lib/client/types";
import { AdminField, FormStatus, SubmitButton } from "./fields";

const initial: ActionState = { ok: false };

function SiteField({ sites, value }: { sites: Site[]; value?: string }) {
  return (
    <AdminField label="Assigned site" hint="This client can only access the preview and launch workspace for this site." wide>
      <select className="admin-input" name="siteId" defaultValue={value ?? ""} required>
        <option value="" disabled>Choose a site…</option>
        {sites.map((site) => (
          <option key={site.id} value={site.id}>
            {site.business.name} · {site.status}
          </option>
        ))}
      </select>
    </AdminField>
  );
}

export function CreateClientAccountForm({
  sites,
  initialSiteId,
}: {
  sites: Site[];
  initialSiteId?: string;
}) {
  const [state, action] = useActionState(createClientAction, initial);
  return (
    <form action={action} className="admin-form">
      <section className="admin-form__section">
        <div className="admin-form__head">
          <div>
            <h2>Client login</h2>
            <p>Set the client password. Choose manual delivery if email is not configured.</p>
          </div>
        </div>
        <div className="admin-form__grid">
          <AdminField label="Client email" hint="Used as the client login username." wide>
            <input
              className="admin-input"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
              placeholder="client@example.com"
            />
          </AdminField>
          <AdminField label="Client password" hint="Use at least 12 characters. Save this password before creating the account." wide>
            <input
              className="admin-input"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
            />
          </AdminField>
          <SiteField sites={sites} value={initialSiteId} />
          <AdminField label="Login delivery" wide>
            <select className="admin-input" name="delivery" defaultValue="email">
              <option value="email">Email login details via SMTP</option>
              <option value="manual">Activate immediately and share privately without email</option>
            </select>
          </AdminField>
        </div>
        <p className="admin-hint">
          The client login URL is <code>/client/login</code>. Clients can view reports only;
          site content, themes and settings remain under Master Admin.
        </p>
      </section>
      <div className="admin-form__footer">
        <FormStatus state={state} />
        <SubmitButton pendingLabel="Creating…">Create client</SubmitButton>
      </div>
    </form>
  );
}

export function EditClientAccountForm({
  account,
  sites,
}: {
  account: ClientAccountView;
  sites: Site[];
}) {
  const [state, action] = useActionState(updateClientAction, initial);
  return (
    <form action={action} className="admin-form">
      <input type="hidden" name="clientId" value={account.id} />
      <section className="admin-form__section">
        <div className="admin-form__head">
          <div>
            <h2>Client details</h2>
            <p>Changing the email sends a new generated password and signs out existing sessions.</p>
          </div>
        </div>
        <div className="admin-form__grid">
          <AdminField label="Client email" hint="Client login username." wide>
            <input
              className="admin-input"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
              defaultValue={account.email}
            />
          </AdminField>
          <SiteField sites={sites} value={account.siteId} />
        </div>
      </section>
      <div className="admin-form__footer">
        <FormStatus state={state} />
        <SubmitButton>Save client details</SubmitButton>
      </div>
    </form>
  );
}
