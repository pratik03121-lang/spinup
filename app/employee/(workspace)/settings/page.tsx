"use client";

import { useActionState } from "react";
import { changeEmployeePasswordAction } from "@/app/employee/actions";
import type { EmployeeActionState } from "@/lib/employee/types";

const initial: EmployeeActionState = { ok: false, message: "" };

export default function EmployeeSettingsPage() {
  const [state, action, pending] = useActionState(changeEmployeePasswordAction, initial);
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
