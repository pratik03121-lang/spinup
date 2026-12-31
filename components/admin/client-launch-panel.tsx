"use client";

import { useActionState } from "react";
import {
  publishClientLaunchAction,
  startClientLaunchAction,
  updateClientAddonRequestAction,
} from "@/app/admin/client-actions";
import type { ClientAccountView } from "@/lib/client/types";
import type { SiteStatus } from "@/lib/sites/types";
import { FormStatus, SubmitButton } from "./fields";

function formattedDate(value: string | null): string {
  return value ? new Date(value).toLocaleString("en-GB") : "Not yet";
}

function LaunchControls({
  account,
}: {
  account: ClientAccountView;
}) {
  const [startState, startAction] = useActionState(startClientLaunchAction, { ok: false });
  const [publishState, publishAction] = useActionState(publishClientLaunchAction, { ok: false });

  return (
    <div className="admin-client-launch-controls">
      {account.launchStage === "submitted" && (
        <form action={startAction}>
          <input type="hidden" name="clientId" value={account.id} />
          <FormStatus state={startState} />
          <SubmitButton>Start admin review</SubmitButton>
        </form>
      )}
      {account.launchStage === "in_progress" && (
        <form action={publishAction}>
          <input type="hidden" name="clientId" value={account.id} />
          <p className="admin-hint">
            Publishing validates and applies this submitted home-page content, then marks the website live in the client dashboard.
          </p>
          <FormStatus state={publishState} />
          <button className="admin-button" type="submit" name="stageDraft" value="yes">Apply to draft for review</button>
          <SubmitButton>Approve &amp; publish website</SubmitButton>
        </form>
      )}
    </div>
  );
}

function AddonRequestControl({
  clientId,
  request,
}: {
  clientId: string;
  request: ClientAccountView["addonRequests"][number];
}) {
  const [state, action] = useActionState(updateClientAddonRequestAction, { ok: false });
  return (
    <form action={action} className="admin-addon-request-control">
      <input type="hidden" name="clientId" value={clientId} />
      <input type="hidden" name="requestId" value={request.id} />
      <span>{request.addon.replace("-", " ")} · {formattedDate(request.requestedAt)}</span>
      <select className="admin-input" name="status" defaultValue={request.status} aria-label={`${request.addon} request status`}>
        <option value="requested">Requested</option>
        <option value="in_progress">In progress</option>
        {request.addon === "website-assistant" ? <>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </> : <option value="complete">Complete</option>}
      </select>
      <SubmitButton className="admin-button admin-button--small">Save status</SubmitButton>
      <FormStatus state={state} />
    </form>
  );
}

export function ClientLaunchPanel({
  accounts,
  siteStatus,
}: {
  accounts: ClientAccountView[];
  siteStatus: SiteStatus;
}) {
  return (
    <section className="admin-panel admin-client-launch-panel">
      <div className="admin-panel__head">
        <div>
          <h2>Client launch &amp; add-on requests</h2>
          <p>Client-submitted content stays private until you review and publish it.</p>
        </div>
        <span>{accounts.length} client login{accounts.length === 1 ? "" : "s"}</span>
      </div>
      {accounts.length === 0 ? (
        <p className="admin-empty">No client login is assigned to this site.</p>
      ) : (
        <div className="admin-client-launch-list">
          {accounts.map((account) => (
            <article className="admin-client-launch-card" key={account.id}>
              <div className="admin-client-launch-card__head">
                <div>
                  <strong>{account.email}</strong>
                  <span className={`admin-pill admin-pill--${account.launchStage === "live" ? "published" : "draft"}`}>
                    {account.launchStage.replace("_", " ")}
                  </span>
                </div>
                <dl>
                  <div><dt>Submitted</dt><dd>{formattedDate(account.launchSubmittedAt)}</dd></div>
                  <div><dt>Review started</dt><dd>{formattedDate(account.launchStartedAt)}</dd></div>
                  <div><dt>Live</dt><dd>{formattedDate(account.launchCompletedAt)}</dd></div>
                </dl>
              </div>
              {account.launchSubmission && (
                <details className="admin-client-launch-content">
                  <summary>Review {account.launchSubmission.sections.length} submitted section(s)</summary>
                  {account.launchSubmission.sections.map((section) => (
                    <section key={section.sectionId}>
                      <h3>{section.title || section.sectionId}</h3>
                      {section.body && <p>{section.body}</p>}
                      {(section.primaryLabel || section.secondaryLabel) && (
                        <p className="admin-hint">Buttons: {[section.primaryLabel, section.secondaryLabel].filter(Boolean).join(" · ")}</p>
                      )}
                      {section.image && (
                        <figure>
                          <img src={section.image} alt={section.imageAlt} />
                          <figcaption>{section.imageAlt || section.image}</figcaption>
                        </figure>
                      )}
                    </section>
                  ))}
                </details>
              )}
              {account.addonRequests.length > 0 && (
                <div className="admin-client-addon-requests">
                  <strong>Add-on requests</strong>
                  <div className="admin-addon-request-list">
                    {account.addonRequests.map((request) => (
                      <AddonRequestControl key={request.id} clientId={account.id} request={request} />
                    ))}
                  </div>
                </div>
              )}
              {account.launchStage === "in_progress" && siteStatus === "archived" && (
                <p className="admin-alert admin-alert--error">Unarchive the site before publishing.</p>
              )}
              <LaunchControls account={account} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
