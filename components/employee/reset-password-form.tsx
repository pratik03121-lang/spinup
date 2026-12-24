"use client";

import { useActionState, useState } from "react";
import { completeEmployeePasswordResetAction } from "@/app/employee/actions";
import type { EmployeeActionState } from "@/lib/employee/types";

const initialState: EmployeeActionState = { ok: false };

export function EmployeeResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(completeEmployeePasswordResetAction, initialState);
  const [visible, setVisible] = useState(false);

  return (
    <form action={action} className="employee-login-form">
      <input type="hidden" name="token" value={token} />
      <label htmlFor="employee-new-password">New password</label>
      <div className="employee-password-field">
        <input
          id="employee-new-password"
          className="employee-input"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
          autoFocus
          placeholder="At least 12 characters"
        />
        <button
          type="button"
          className="employee-password-toggle"
          onClick={() => setVisible((current) => !current)}
          aria-pressed={visible}
          aria-controls="employee-new-password employee-confirm-password"
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>

      <label htmlFor="employee-confirm-password">Confirm new password</label>
      <input
        id="employee-confirm-password"
        className="employee-input"
        name="confirmPassword"
        type={visible ? "text" : "password"}
        autoComplete="new-password"
        minLength={12}
        maxLength={128}
        required
        placeholder="Repeat the new password"
      />

      {state.message && (
        <p className="employee-status is-error" role="alert">
          {state.message}
        </p>
      )}
      <button className="employee-button employee-button--primary" type="submit" disabled={pending}>
        {pending ? "Updating password…" : "Update password"}
      </button>
    </form>
  );
}
