"use client";

import { useActionState, useState } from "react";
import type { ChangeEvent } from "react";
import { resetPasswordAction, type ActionState } from "@/app/admin/actions";

const initial: ActionState = { ok: false };

export function ResetPasswordForm({ available }: { available: boolean }) {
  const [state, action, pending] = useActionState(resetPasswordAction, initial);
  const [visible, setVisible] = useState(false);
  const [values, setValues] = useState({ recoveryCode: "", password: "", confirmPassword: "" });

  function change(field: keyof typeof values) {
    return (event: ChangeEvent<HTMLInputElement>) =>
      setValues((current) => ({ ...current, [field]: event.target.value }));
  }

  return (
    <form action={action} className="admin-login-form">
      <label className="admin-label" htmlFor="recoveryCode">
        Recovery code
      </label>
      <input
        id="recoveryCode"
        name="recoveryCode"
        type="text"
        autoComplete="off"
        spellCheck={false}
        required
        disabled={!available}
        value={values.recoveryCode}
        onChange={change("recoveryCode")}
        className="admin-input"
        placeholder="Enter the server recovery code"
      />

      <label className="admin-label" htmlFor="newPassword">
        New password
      </label>
      <div className="admin-password-field">
        <input
          id="newPassword"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          required
          minLength={10}
          maxLength={200}
          disabled={!available}
          value={values.password}
          onChange={change("password")}
          className="admin-input"
          placeholder="At least 10 characters"
        />
        <button
          type="button"
          className="admin-password-toggle"
          onClick={() => setVisible((value) => !value)}
          aria-pressed={visible}
          aria-controls="newPassword confirmPassword"
          disabled={!available}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>

      <label className="admin-label" htmlFor="confirmPassword">
        Confirm new password
      </label>
      <input
        id="confirmPassword"
        name="confirmPassword"
        type={visible ? "text" : "password"}
        autoComplete="new-password"
        required
        minLength={10}
        maxLength={200}
        disabled={!available}
        value={values.confirmPassword}
        onChange={change("confirmPassword")}
        className="admin-input"
        placeholder="Repeat the new password"
      />

      {state.message && (
        <p className="admin-alert admin-alert--error" role="alert">
          {state.message}
        </p>
      )}

      <button
        type="submit"
        className="admin-button admin-button--primary"
        disabled={pending || !available}
      >
        {pending ? "Updating password…" : "Update password"}
      </button>
      <p className="admin-field__hint">
        When <code>ADMIN_SESSION_SECRET</code> is unset, changing the password also signs out other
        active sessions.
      </p>
    </form>
  );
}
