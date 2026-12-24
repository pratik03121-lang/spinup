"use client";

import { useActionState } from "react";
import { setSiteDemoAction } from "@/app/admin/site-actions";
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
