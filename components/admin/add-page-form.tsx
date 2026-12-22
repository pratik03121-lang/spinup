"use client";

import { useState } from "react";
import { useActionState } from "react";
import { addPageAction, type ActionState } from "@/app/admin/actions";
import { AdminField, FormStatus, SubmitButton } from "@/components/admin/fields";
import { slugify } from "@/lib/sites/factory";

const initial: ActionState = { ok: false };

export function AddPageForm({ siteId }: { siteId: string }) {
  const [state, action] = useActionState(addPageAction, initial);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);

  return (
    <form action={action} className="admin-form">
      <input type="hidden" name="siteId" value={siteId} />
      <div className="admin-form__grid">
        <AdminField label="Page title">
          <input
            className="admin-input"
            name="title"
            required
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              if (!slugEdited) setSlug(slugify(event.target.value));
            }}
          />
        </AdminField>
        <AdminField label="Page slug" hint="Lowercase words separated by hyphens.">
          <input
            className="admin-input"
            name="slug"
            pattern="[a-z0-9\-]+"
            value={slug}
            onChange={(event) => {
              setSlugEdited(true);
              setSlug(slugify(event.target.value));
            }}
          />
        </AdminField>
      </div>
      <FormStatus state={state} />
      <div className="admin-actions">
        <SubmitButton pendingLabel="Creating page…">Create page</SubmitButton>
      </div>
    </form>
  );
}
