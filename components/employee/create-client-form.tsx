"use client";

import { useActionState } from "react";
import { createEmployeeClientAction } from "@/app/employee/client-actions";
import type { EmployeeActionState } from "@/lib/employee/types";

const initialState: EmployeeActionState = { ok: false };

export function CreateEmployeeClientForm({
  sites,
}: {
  sites: { id: string; businessName: string; status: string }[];
}) {
  const [state, action, pending] = useActionState(createEmployeeClientAction, initialState);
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
      <select id="assigned-site" className="employee-input" name="siteId" required defaultValue="">
        <option value="" disabled>Choose an unassigned site…</option>
        {sites.map((site) => (
          <option key={site.id} value={site.id}>
            {site.businessName} · {site.status}
          </option>
        ))}
      </select>

      <label htmlFor="delivery">Login delivery</label>
      <select id="delivery" className="employee-input" name="delivery" defaultValue="email">
        <option value="email">Email login details</option>
        <option value="manual">Share password privately</option>
      </select>
      <p className="employee-form__hint">
        Sites are prepared by the Master Admin. Demo sites and sites already assigned to another client are not available.
      </p>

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
