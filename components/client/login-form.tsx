"use client";

import { useActionState } from "react";
import { loginClientAction } from "@/app/client/actions";
import type { ClientActionState } from "@/lib/client/types";

const initial: ClientActionState = { ok: false };

export function ClientLoginForm() {
  const [state, action, pending] = useActionState(loginClientAction, initial);
  return (
    <form action={action} className="client-login-form">
      <label htmlFor="client-email">Email address</label>
      <input
        id="client-email"
        name="email"
        type="email"
        autoComplete="username"
        required
        maxLength={254}
        placeholder="you@example.com"
      />
      <label htmlFor="client-password">Password</label>
      <input
        id="client-password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        maxLength={200}
        placeholder="Enter your password"
      />
      {state.message && <p className="client-login-error" role="alert">{state.message}</p>}
      <button type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in to reports"}
      </button>
    </form>
  );
}
