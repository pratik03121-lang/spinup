"use client";

import { useActionState } from "react";
import {
  deleteClientAction,
  sendClientCredentialsAction,
  toggleClientStatusAction,
} from "@/app/admin/client-actions";
import type { ActionState } from "@/app/admin/actions";
import { ConfirmSubmit } from "./confirm-submit";
import { FormStatus, SubmitButton } from "./fields";

const initial: ActionState = { ok: false };

export function ClientAccountActions({
  clientId,
  isActive,
  credentialsSent,
}: {
  clientId: string;
  isActive: boolean;
  credentialsSent: boolean;
}) {
  const [status, statusAction, statusPending] = useActionState(toggleClientStatusAction, initial);
  const [emailStatus, emailAction] = useActionState(sendClientCredentialsAction, initial);

  return (
    <section className="admin-panel client-admin-actions">
      <div className="admin-panel__head">
        <h2>Access control</h2>
        <span className={`admin-pill admin-pill--${isActive ? "published" : "archived"}`}>
          {isActive ? "Active" : credentialsSent ? "Deactivated" : "Pending email"}
        </span>
      </div>
      <p className="admin-hint">
        {isActive
          ? "This client can sign in to preview the assigned site and use its launch workspace."
          : credentialsSent
            ? "Client sign-in is disabled. Existing sessions are revoked."
            : "Activate without email to keep the current password. Only do this if the client already has it."}
      </p>
      <div className="client-admin-actions__buttons">
        <form action={statusAction}>
          <input type="hidden" name="intent" value={isActive ? "disable" : credentialsSent ? "enable" : "manual"} />
          <input type="hidden" name="clientId" value={clientId} />
          <button
            type="submit"
            className={`admin-button${isActive ? " admin-button--danger" : " admin-button--primary"}`}
            disabled={statusPending}
          >
            {statusPending ? "Updating…" : isActive ? "Deactivate client" : credentialsSent ? "Activate client" : "Activate without email"}
          </button>
        </form>
        <form action={emailAction}>
          <input type="hidden" name="clientId" value={clientId} />
          <SubmitButton className="admin-button" pendingLabel="Sending…">
            Send / reset login details
          </SubmitButton>
        </form>
        <form action={deleteClientAction}>
          <input type="hidden" name="clientId" value={clientId} />
          <ConfirmSubmit
            message="Delete this client login? The assigned site and its SEO reports will not be deleted."
            className="admin-button admin-button--danger"
          >
            Delete client login
          </ConfirmSubmit>
        </form>
      </div>
      <FormStatus state={status} />
      <FormStatus state={emailStatus} />
    </section>
  );
}
