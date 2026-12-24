"use client";

import { useActionState } from "react";
import { loginEmployeeAction } from "@/app/employee/actions";
import type { EmployeeActionState } from "@/lib/employee/types";

const initialState: EmployeeActionState = { ok: false };

export function EmployeeLoginForm() {
  const [state, action, pending] = useActionState(loginEmployeeAction, initialState);
  return (
    <form action={action} className="employee-login-form">
      <label htmlFor="employee-email">Email address</label>
      <input
        id="employee-email"
        className="employee-input"
        name="email"
        type="email"
        autoComplete="username"
        maxLength={254}
        required
        autoFocus
      />
      <label htmlFor="employee-password">Password</label>
      <input
        id="employee-password"
        className="employee-input"
        name="password"
        type="password"
        autoComplete="current-password"
        maxLength={200}
        required
      />
      {state.message && <p className="employee-status is-error" role="alert">{state.message}</p>}
      <button className="employee-button employee-button--primary" type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
