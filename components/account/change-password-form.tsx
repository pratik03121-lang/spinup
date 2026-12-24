"use client";

import { useActionState } from "react";
import type { PasswordChangeAction, PasswordChangeState } from "@/lib/auth/types";

const initialState: PasswordChangeState = { ok: false };

export function ChangePasswordForm({
  action,
  variant,
}: {
  action: PasswordChangeAction;
  variant: "admin" | "client" | "employee";
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const admin = variant === "admin";
  const employee = variant === "employee";
  const prefix = variant;
  const inputClass = admin ? "admin-input" : employee ? "employee-input" : "client-form-input";
  const labelClass = admin ? "admin-label" : employee ? "" : "client-form-label";
  const minLength = employee ? 12 : 10;
  const maxLength = employee ? 128 : 200;

  return (
    <form
      action={formAction}
      className={
        admin
          ? "admin-login-form"
          : employee
            ? "employee-form"
            : "client-launch-form client-password-form"
      }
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
        minLength={minLength}
        maxLength={maxLength}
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
        minLength={minLength}
        maxLength={maxLength}
        required
        className={inputClass}
      />

      {state.message && (
        <p
          className={
            admin
              ? `admin-alert admin-alert--${state.ok ? "success" : "error"}`
              : employee
                ? `employee-status is-${state.ok ? "success" : "error"}`
                : `client-form-status is-${state.ok ? "success" : "error"}`
          }
          role={state.ok ? "status" : "alert"}
        >
          {state.message}
        </p>
      )}

      <button
        type="submit"
        className={
          admin
            ? "admin-button admin-button--primary"
            : employee
              ? "employee-button employee-button--primary"
              : "client-welcome__continue"
        }
        disabled={pending}
      >
        {pending ? "Updating password…" : "Change password"}
      </button>
      <p className={admin ? "admin-field__hint" : employee ? "employee-form__hint" : "client-password-form__hint"}>
        Use a password with at least {minLength} characters.
      </p>
    </form>
  );
}
