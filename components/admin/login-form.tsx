"use client";

import { useActionState, useState } from "react";
import { loginAction, type ActionState } from "@/app/admin/actions";

const initial: ActionState = { ok: false };

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, initial);
  const [visible, setVisible] = useState(false);

  return (
    <form action={action} className="admin-login-form">
      <label className="admin-label" htmlFor="password">
        Admin password
      </label>
      <div className="admin-password-field">
        <input
          id="password"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete="current-password"
          required
          autoFocus
          className="admin-input"
          placeholder="Enter your password"
        />
        <button
          type="button"
          className="admin-password-toggle"
          onClick={() => setVisible((value) => !value)}
          aria-pressed={visible}
          aria-controls="password"
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {state.message && (
        <p className="admin-alert admin-alert--error" role="alert">
          {state.message}
        </p>
      )}
      <button type="submit" className="admin-button admin-button--primary" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
