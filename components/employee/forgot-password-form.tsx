"use client";

import { useActionState } from "react";
import { requestEmployeePasswordResetAction } from "@/app/employee/actions";
import type { EmployeeActionState } from "@/lib/employee/types";

const initialState: EmployeeActionState = { ok: false };

export function EmployeeForgotPasswordForm({ available }: { available: boolean }) {
  const [state, action, pending] = useActionState(requestEmployeePasswordResetAction, initialState);

  return (
    <form action={action} className="employee-login-form">
      <label htmlFor="employee-reset-email">Employee email address</label>
      <input
        id="employee-reset-email"
        className="employee-input"
        name="email"
        type="email"
        autoComplete="email"
        maxLength={254}
        required
        autoFocus
        disabled={!available}
        placeholder="employee@example.com"
      />
      {state.message && (
        <p className={`employee-status ${state.ok ? "is-success" : "is-error"}`} role={state.ok ? "status" : "alert"}>
          {state.message}
        </p>
      )}
      <button className="employee-button employee-button--primary" type="submit" disabled={pending || !available}>
        {pending ? "Sending reset link…" : "Send reset link"}
      </button>
    </form>
  );
}
