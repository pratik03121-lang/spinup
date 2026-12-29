"use client";

import { industries, industryKeys } from "@/lib/sites/industry";
import { useActionState } from "react";
import { createThemeAction, type ActionState } from "@/app/admin/actions";
import { AdminField, FormStatus, SubmitButton } from "@/components/admin/fields";
import { themeTierKeys, themeTierMeta } from "@/lib/sites/plans";
import type { Theme } from "@/lib/sites/types";

const initial: ActionState = { ok: false };

export function ThemeCreateForm({ themes }: { themes: Theme[] }) {
  const [state, action] = useActionState(createThemeAction, initial);

  return (
    <form action={action} className="admin-form">
      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>New design theme</h2>
          <p>
            Start from a blank palette or copy an existing theme. You can change every
            colour, typeface and layout rule afterwards.
          </p>
        </div>
        <div className="admin-form__grid">
          <AdminField label="Theme name">
            <input className="admin-input" name="name" required minLength={2} maxLength={60} />
          </AdminField>
          <AdminField label="Industry"><select name="industry" className="admin-input"><option value="">Use preset or general</option>{industryKeys.map(key=><option key={key} value={key}>{industries[key].name}</option>)}</select></AdminField>
          <AdminField label="Export technology"><select className="admin-input" name="technology"><option value="nextjs">React + CMS</option><option value="wordpress-acf">WordPress + ACF</option></select></AdminField>
          <AdminField label="Package tier" hint="Controls which plans show this theme.">
            <select className="admin-input" name="tier" defaultValue="1.0">
              {themeTierKeys.map((tier) => (
                <option key={tier} value={tier}>
                  {themeTierMeta[tier].label}
                </option>
              ))}
            </select>
          </AdminField>
          <AdminField label="Start from">
            <select className="admin-input" name="presetId" defaultValue="">
              <option value="">Blank palette</option>
              {themes.map((theme) => (
                <option key={theme.id} value={theme.id}>
                  {theme.name}
                </option>
              ))}
            </select>
          </AdminField>
          <AdminField label="Description" hint="Shown in the theme library and site editor." wide>
            <textarea
              className="admin-input admin-textarea"
              name="description"
              required
              minLength={10}
              maxLength={200}
              rows={3}
              placeholder="Warm neutrals, editorial serif headlines and a full-bleed hero."
            />
          </AdminField>
        </div>
      </section>

      <div className="admin-form__footer">
        <FormStatus state={state} />
        <SubmitButton pendingLabel="Creating theme…">Create theme</SubmitButton>
      </div>
    </form>
  );
}
