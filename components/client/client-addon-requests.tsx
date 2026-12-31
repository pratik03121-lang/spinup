"use client";

import { useActionState } from "react";
import { requestClientAddonAction } from "@/app/client/actions";
import type { ClientAddonKey, ClientAddonRequest, ClientActionState } from "@/lib/client/types";

const initial: ClientActionState = { ok: false };

const addons: { key: ClientAddonKey; title: string; detail: string }[] = [
  { key: "backlinks", title: "Backlink building", detail: "Earn relevant links that support your site's authority." },
  { key: "guest-posts", title: "Guest posts", detail: "Request editorial placements on relevant publications." },
  { key: "ai-seo", title: "AI SEO", detail: "Request AI-assisted content and on-page optimization." },
  { key: "website-assistant", title: "Website assistant, live chat and booking", detail: "Ask your site administrator to review this add-on." },
  { key: "geo", title: "GEO optimization", detail: "Improve visibility in AI answer engines with structured, factual content." },
];

function AddonRequestButton({
  addon,
  request,
}: {
  addon: ClientAddonKey;
  request?: ClientAddonRequest;
}) {
  const [state, action, pending] = useActionState(requestClientAddonAction, initial);
  const isOpen = request && request.status !== "complete" && request.status !== "rejected";

  return (
    <form action={action} className="client-addon-card">
      <input type="hidden" name="addon" value={addon} />
      <div>
        <h3>{addons.find((entry) => entry.key === addon)?.title}</h3>
        <p>{addons.find((entry) => entry.key === addon)?.detail}</p>
        {request && (
          <span className={`client-addon-status client-addon-status--${request.status}`}>
            {request.status === "in_progress" ? "In progress" : request.status === "complete" ? "Complete" : request.status === "approved" ? "Approved" : request.status === "rejected" ? "Rejected" : "Requested"}
          </span>
        )}
        {state.message && (
          <p className={state.ok ? "client-addon-message" : "client-addon-message is-error"} role={state.ok ? "status" : "alert"}>
            {state.message}
          </p>
        )}
      </div>
      <button type="submit" disabled={pending || Boolean(isOpen)}>
        {pending ? "Sending…" : isOpen ? "Request sent" : "Request add-on"}
      </button>
    </form>
  );
}

export function ClientAddonRequests({ requests }: { requests: ClientAddonRequest[] }) {
  return (
    <div className="client-addon-grid">
      {addons.map((addon) => {
        const request = [...requests]
          .reverse()
          .find((entry) => entry.addon === addon.key);
        return <AddonRequestButton key={addon.key} addon={addon.key} request={request} />;
      })}
    </div>
  );
}
