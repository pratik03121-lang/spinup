"use client";

import { useActionState, useState } from "react";
import { createClientAction, updateClientAction } from "@/app/admin/client-actions";
import type { ActionState } from "@/app/admin/actions";
import { planKeys, plans, themesForPlan, themeTierOf } from "@/lib/sites/plans";
import type { PlanKey, Site, Theme } from "@/lib/sites/types";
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
  themes,
  initialSiteId,
}: {
  sites: Site[];
  themes: Theme[];
  initialSiteId?: string;
}) {
  const [state, action] = useActionState(createClientAction, initial);
  const defaultSite = sites.find((site) => site.id === initialSiteId);
  const [siteId, setSiteId] = useState(defaultSite?.id ?? "");
  const [plan, setPlan] = useState<PlanKey>(defaultSite?.plan ?? "starter");
  const availableThemes = themesForPlan(themes, plan);
  const [themeId, setThemeId] = useState(
    defaultSite && availableThemes.some((t) => t.id === defaultSite.themeId)
      ? defaultSite.themeId
      : availableThemes[0]?.id ?? "",
  );
  const limits = plans[plan];

  return (
    <form action={action} className="admin-form">
      <section className="admin-form__section">
        <div className="admin-form__head">
          <div>
            <h2>Client login</h2>
            <p>Choose the package and theme for this client. Once created, the selected theme is finalized and locked on their site.</p>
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
          <AdminField label="Assigned site" hint="This client can only access the preview and launch workspace for this site." wide>
            <select
              className="admin-input"
              name="siteId"
              value={siteId}
              onChange={(event) => {
                const nextId = event.target.value;
                setSiteId(nextId);
                const chosen = sites.find((s) => s.id === nextId);
                if (chosen) {
                  const nextPlan = chosen.plan ?? "starter";
                  setPlan(nextPlan);
                  const matching = themesForPlan(themes, nextPlan);
                  setThemeId(
                    matching.some((t) => t.id === chosen.themeId)
                      ? chosen.themeId
                      : matching[0]?.id ?? "",
                  );
                }
              }}
              required
            >
              <option value="" disabled>Choose a site…</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.business.name} · {site.status}
                </option>
              ))}
            </select>
          </AdminField>
          <AdminField label="Package / plan" hint={limits.description}>
            <select
              className="admin-input"
              name="plan"
              value={plan}
              onChange={(event) => {
                const nextPlan = event.target.value as PlanKey;
                setPlan(nextPlan);
                const matching = themesForPlan(themes, nextPlan);
                if (!matching.some((t) => t.id === themeId)) {
                  setThemeId(matching[0]?.id ?? "");
                }
              }}
              required
            >
              {planKeys.map((key) => (
                <option key={key} value={key}>{plans[key].name}</option>
              ))}
            </select>
          </AdminField>
          <AdminField label="Final theme for client" hint={`Showing ${availableThemes.length} theme${availableThemes.length === 1 ? "" : "s"} for ${limits.name}.`}>
            <select
              className="admin-input"
              name="themeId"
              value={themeId}
              onChange={(event) => setThemeId(event.target.value)}
              required
            >
              <option value="" disabled>Choose a theme…</option>
              {availableThemes.map((theme) => (
                <option key={theme.id} value={theme.id}>
                  {theme.name} ({themeTierOf(theme)})
                </option>
              ))}
            </select>
          </AdminField>
          <AdminField label="Login delivery" wide>
            <select className="admin-input" name="delivery" defaultValue="email">
              <option value="email">Email login details via SMTP</option>
              <option value="manual">Activate immediately and share privately without email</option>
            </select>
          </AdminField>
        </div>
        <p className="admin-hint">
          The client login URL is <code>/client/login</code>. The selected theme is locked as final for this client and shown in their dashboard preview.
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
