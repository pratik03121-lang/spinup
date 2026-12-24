"use client";

import { useActionState, useState } from "react";
import { createEmployeeClientAction } from "@/app/employee/client-actions";
import type { EmployeeActionState } from "@/lib/employee/types";
import { plans, themesForPlan } from "@/lib/sites/plans";
import type { PlanKey, ThemeTier } from "@/lib/sites/types";

const initialState: EmployeeActionState = { ok: false };
const selectablePlans: PlanKey[] = ["starter", "growth", "pro"];

export function CreateEmployeeClientForm({
  sites,
  themes,
}: {
  sites: { id: string; businessName: string; status: string; plan: PlanKey; themeId: string }[];
  themes: { id: string; name: string; tier: ThemeTier }[];
}) {
  const [state, action, pending] = useActionState(createEmployeeClientAction, initialState);
  const [siteId, setSiteId] = useState("");
  const [plan, setPlan] = useState<PlanKey>("starter");
  const matchingThemes = themesForPlan(themes, plan);
  const [themeId, setThemeId] = useState(matchingThemes[0]?.id ?? "");

  return (
    <form action={action} className="employee-form">
      <label htmlFor="client-email">Client email</label>
      <input
        id="client-email"
        className="employee-input"
        name="email"
        type="email"
        autoComplete="email"
        maxLength={254}
        required
        placeholder="client@example.com"
      />

      <label htmlFor="client-password">Initial password</label>
      <input
        id="client-password"
        className="employee-input"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={12}
        maxLength={128}
        required
      />

      <label htmlFor="assigned-site">Prepared client site</label>
      <select
        id="assigned-site"
        className="employee-input"
        name="siteId"
        required
        value={siteId}
        onChange={(event) => {
          const nextId = event.target.value;
          setSiteId(nextId);
          const chosen = sites.find((s) => s.id === nextId);
          if (chosen) {
            const nextPlan = selectablePlans.includes(chosen.plan) ? chosen.plan : "starter";
            setPlan(nextPlan);
            const nextThemes = themesForPlan(themes, nextPlan);
            setThemeId(
              nextThemes.some((t) => t.id === chosen.themeId)
                ? chosen.themeId
                : nextThemes[0]?.id ?? "",
            );
          }
        }}
      >
        <option value="" disabled>Choose an unassigned site…</option>
        {sites.map((site) => (
          <option key={site.id} value={site.id}>
            {site.businessName} · {site.status}
          </option>
        ))}
      </select>

      <label htmlFor="client-plan">Package / plan</label>
      <select
        id="client-plan"
        className="employee-input"
        name="plan"
        value={plan}
        onChange={(event) => {
          const nextPlan = event.target.value as PlanKey;
          setPlan(nextPlan);
          const nextThemes = themesForPlan(themes, nextPlan);
          if (!nextThemes.some((t) => t.id === themeId)) {
            setThemeId(nextThemes[0]?.id ?? "");
          }
        }}
        required
      >
        {selectablePlans.map((key) => (
          <option key={key} value={key}>{plans[key].name}</option>
        ))}
      </select>
      <p className="employee-form__hint">{plans[plan].description}</p>

      <label htmlFor="client-theme">Final theme for client</label>
      <select
        id="client-theme"
        className="employee-input"
        name="themeId"
        value={themeId}
        onChange={(event) => setThemeId(event.target.value)}
        required
      >
        <option value="" disabled>Choose a theme…</option>
        {matchingThemes.map((theme) => (
          <option key={theme.id} value={theme.id}>
            {theme.name} ({theme.tier})
          </option>
        ))}
      </select>
      <p className="employee-form__hint">
        Showing {matchingThemes.length} theme{matchingThemes.length === 1 ? "" : "s"} for {plans[plan].name}. This theme will be locked as final for the client.
      </p>

      <label htmlFor="delivery">Login delivery</label>
      <select id="delivery" className="employee-input" name="delivery" defaultValue="email">
        <option value="email">Email login details</option>
        <option value="manual">Share password privately</option>
      </select>

      {state.message && (
        <p className={`employee-status ${state.ok ? "is-success" : "is-error"}`} role={state.ok ? "status" : "alert"}>
          {state.message}
        </p>
      )}
      <button className="employee-button employee-button--primary" type="submit" disabled={pending}>
        {pending ? "Creating client…" : "Create client"}
      </button>
    </form>
  );
}
