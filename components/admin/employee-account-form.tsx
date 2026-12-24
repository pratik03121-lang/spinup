"use client";

import { useActionState } from "react";
import { createEmployeeAction, resetEmployeePasswordAction, toggleEmployeeAction } from "@/app/admin/employee-actions";
import type { ActionState } from "@/app/admin/actions";
import type { EmployeeAccount } from "@/lib/employee/types";

const initial: ActionState = { ok: false };

function EmployeeFormStatus({ state }: { state: ActionState }) {
  if (!state.message) return null;
  return (
    <p
      className={`admin-alert ${state.ok ? "admin-alert--success" : "admin-alert--error"}`}
      role={state.ok ? "status" : "alert"}
    >
      {state.message}
    </p>
  );
}

export function EmployeeAccountForm() {
  const [state, action, pending] = useActionState(createEmployeeAction, initial);
  return (
    <form action={action} className="admin-form">
      <section className="admin-form__section">
        <div className="admin-form__head">
          <div>
            <h2>Create employee login</h2>
            <p>Only Master Admin can create employee accounts. Share the password privately; employees sign in at /employee/login.</p>
          </div>
        </div>
        <div className="admin-form__grid">
          <label className="admin-field admin-field--wide">
            <span className="admin-label">Employee email</span>
            <input
              className="admin-input"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
              placeholder="employee@example.com"
            />
            <span className="admin-field__hint">Used as the employee login username.</span>
          </label>
          <label className="admin-field admin-field--wide">
            <span className="admin-label">Initial password</span>
            <input
              className="admin-input"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
            />
            <span className="admin-field__hint">At least 12 characters. Share it privately.</span>
          </label>
        </div>
      </section>
      <div className="admin-form__footer">
        <EmployeeFormStatus state={state} />
        <button className="admin-button admin-button--primary" type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create employee"}
        </button>
      </div>
    </form>
  );
}

export function EmployeeAccessForm({
  employee,
}: {
  employee: Pick<EmployeeAccount, "id" | "email" | "isActive">;
}) {
  const [state, action, pending] = useActionState(toggleEmployeeAction, initial);
  const intent = employee.isActive ? "disable" : "enable";
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (intent === "disable" && !window.confirm(`Disable employee access for ${employee.email}?`)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="employeeId" value={employee.id} />
      <input type="hidden" name="intent" value={intent} />
      <button type="submit" className="admin-text-link" disabled={pending}>
        {pending ? "Saving…" : employee.isActive ? "Disable" : "Enable"}
      </button>
      <EmployeeFormStatus state={state} />
    </form>
  );
}

export function EmployeeResetPasswordForm({
  employee,
}: {
  employee: Pick<EmployeeAccount, "id" | "email">;
}) {
  const [state, action, pending] = useActionState(resetEmployeePasswordAction, initial);
  return (
    <details>
      <summary className="admin-text-link" style={{ cursor: "pointer" }}>
        Reset password
      </summary>
      <form action={action} className="admin-row-actions" style={{ marginTop: "0.5rem", flexWrap: "wrap" }}>
        <input type="hidden" name="employeeId" value={employee.id} />
        <input
          className="admin-input"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
          aria-label={`New password for ${employee.email}`}
          placeholder="New password (12+ chars)"
          style={{ maxWidth: "220px" }}
        />
        <button type="submit" className="admin-button admin-button--small" disabled={pending}>
          {pending ? "Saving…" : "Update"}
        </button>
        <EmployeeFormStatus state={state} />
      </form>
    </details>
  );
}
