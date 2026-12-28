"use client";

import { useActionState } from "react";
import { changeClientPasswordAction } from "@/app/client/actions";
import type { ClientActionState } from "@/lib/client/types";

const initial: ClientActionState = { ok: false, message: "" };

export default function ClientSettingsPage() {
  const [state, action, pending] = useActionState(changeClientPasswordAction, initial);
  return (
    <>
      <h1>Settings</h1>
      <form action={action} style={{ maxWidth: 420, display: "grid", gap: 12 }}>
        <label>
          Current password
          <input name="currentPassword" type="password" required />
        </label>
        <label>
          New password
          <input name="password" type="password" required />
        </label>
        <label>
          Confirm new password
          <input name="confirmPassword" type="password" required />
        </label>
        <button type="submit" disabled={pending}>{pending ? "Saving…" : "Change password"}</button>
        {state.message && <p role="status">{state.message}</p>}
      </form>
    </>
  );
}
