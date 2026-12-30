"use client";

import { useActionState } from "react";
import { setSiteDemoAction, setSiteDemoSimpleAction } from "@/app/admin/site-actions";
import type { ActionState } from "@/app/admin/actions";
import { FormStatus } from "./fields";

const initial: ActionState = { ok: false };

export function SiteDemoToggle({ siteId, isDemo }: { siteId: string; isDemo: boolean }) {
  const [state, action, pending] = useActionState(setSiteDemoAction, initial);
  return (
    <section className="admin-panel">
      <div className="admin-panel__head">
        <div>
          <h2>Employee demo catalog</h2>
          <p>Only Master Admin can choose sites employees may show to prospects.</p>
        </div>
        <span className={`admin-pill admin-pill--${isDemo ? "published" : "draft"}`}>
          {isDemo ? "Listed for employees" : "Not listed"}
        </span>
      </div>
      <form action={action} className="admin-row-actions">
        <input type="hidden" name="siteId" value={siteId} />
        <button
          type="submit"
          name="isDemo"
          value={isDemo ? "false" : "true"}
          className="admin-button"
          disabled={pending}
        >
          {pending ? "Saving…" : isDemo ? "Remove from demo catalog" : "Add to demo catalog"}
        </button>
        <FormStatus state={state} />
      </form>
    </section>
  );
}

export function SiteDemoListButton({ siteId, isDemo, status, bare = false }: { siteId: string; isDemo: boolean; status: string; bare?: boolean }) {
  const [state, action, pending] = useActionState(setSiteDemoAction, initial);
  const archived = status === "archived";
  if (bare) {
    return (
      <button
        type="submit"
        formAction={setSiteDemoSimpleAction}
        name="demoToggle"
        value={`${siteId}|${isDemo ? "false" : "true"}`}
        className="admin-text-link"
        disabled={archived && !isDemo}
        title={archived && !isDemo ? "Unarchive site before listing it as an employee demo" : undefined}
        style={{ background: "none", border: 0, cursor: pending || (archived && !isDemo) ? "not-allowed" : "pointer", padding: 0, font: "inherit" }}
      >
        {isDemo ? "Disable demo" : "Enable demo"}
      </button>
    );
  }
  return (
    <form action={action} style={{ display: "inline" }}>
      <input type="hidden" name="siteId" value={siteId} />
      <button
        type="submit"
        name="isDemo"
        value={isDemo ? "false" : "true"}
        className="admin-text-link"
        disabled={pending || (archived && !isDemo)}
        title={archived && !isDemo ? "Unarchive site before listing it as an employee demo" : undefined}
        style={{ background: "none", border: 0, cursor: pending || (archived && !isDemo) ? "not-allowed" : "pointer", padding: 0, font: "inherit" }}
      >
        {pending ? "Saving…" : isDemo ? "Disable demo" : "Enable demo"}
      </button>
      {state.message && !state.ok && (
        <span className="admin-field__hint" role="alert" style={{ display: "block", color: "#a33a2c" }}>
          {state.message}
        </span>
      )}
    </form>
  );
}
