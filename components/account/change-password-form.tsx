"use client";

import { useActionState } from "react";
import type { PasswordChangeAction, PasswordChangeState } from "@/lib/auth/types";

const initialState: PasswordChangeState = { ok: false };

export function ChangePasswordForm({
  action,
  variant,
}: {
  action: PasswordChangeAction;
  variant: "admin" | "client";
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const admin = variant === "admin";
  const prefix = admin ? "admin" : "client";
  const inputClass = admin ? "admin-input" : "client-form-input";
  const labelClass = admin ? "admin-label" : "client-form-label";

  return (
    <form
      action={formAction}
      className={admin ? "admin-login-form" : "client-launch-form client-password-form"}
    >
      <label className={labelClass} htmlFor={`${prefix}-current-password`}>
        Current password
      </label>
      <input
        id={`${prefix}-current-password`}
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        required
        className={inputClass}
      />

      <label className={labelClass} htmlFor={`${prefix}-new-password`}>
        New password
      </label>
      <input
        id={`${prefix}-new-password`}
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={10}
        maxLength={200}
        required
        className={inputClass}
      />

      <label className={labelClass} htmlFor={`${prefix}-confirm-password`}>
        Confirm new password
      </label>
      <input
        id={`${prefix}-confirm-password`}
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        minLength={10}
        maxLength={200}
        required
        className={inputClass}
      />

      {state.message && (
        <p
          className={
            admin
              ? `admin-alert admin-alert--${state.ok ? "success" : "error"}`
              : `client-form-status is-${state.ok ? "success" : "error"}`
          }
          role={state.ok ? "status" : "alert"}
        >
          {state.message}
        </p>
      )}

      <button
        type="submit"
        className={admin ? "admin-button admin-button--primary" : "client-welcome__continue"}
        disabled={pending}
      >
        {pending ? "Updating password…" : "Change password"}
      </button>
      <p className={admin ? "admin-field__hint" : "client-password-form__hint"}>
        Use a password with at least 10 characters.
      </p>
    </form>
  );
}
