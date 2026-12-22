"use client";

import { useState } from "react";
import { useActionState } from "react";
import { deleteMediaAction, uploadMediaAction, type ActionState } from "@/app/admin/actions";
import { FormStatus, SubmitButton } from "@/components/admin/fields";
import type { MediaItem } from "@/lib/sites/store";

const initial: ActionState = { ok: false };

function CopyPath({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="admin-button admin-button--small"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? "Copied" : "Copy path"}
    </button>
  );
}

export function MediaUploader() {
  const [state, action] = useActionState(uploadMediaAction, initial);
  const [filename, setFilename] = useState("");

  return (
    <form action={action} className="admin-form">
      <div className="admin-file-drop">
        <label className="admin-label" htmlFor="media-file">
          Upload an image
        </label>
        <input
          id="media-file"
          className="admin-input"
          type="file"
          name="file"
          accept="image/webp,image/avif,image/jpeg,image/png,image/svg+xml"
          required
          onChange={(event) => setFilename(event.target.files?.[0]?.name ?? "")}
        />
        <p className="admin-field__hint">
          WebP, AVIF, JPEG, PNG or SVG · up to 8 MB. Images are written to
          <code> public/uploads</code> and appear in every image picker.
        </p>
        {filename && <p className="admin-field__hint">Selected: {filename}</p>}
        <FormStatus state={state} />
        {state.ok && state.message && (
          <div className="admin-copy">
            <input className="admin-input" readOnly value={state.message} aria-label="Uploaded file path" />
            <CopyPath value={state.message} />
          </div>
        )}
        <div className="admin-actions">
          <SubmitButton pendingLabel="Uploading…">Upload image</SubmitButton>
        </div>
      </div>
    </form>
  );
}

export function MediaCard({ item, deletable }: { item: MediaItem; deletable: boolean }) {
  return (
    <article className="admin-media-card">
      <div className="admin-media-card__media">
        <img src={item.src} alt="" loading="lazy" />
      </div>
      <div className="admin-media-card__body">
        <span className="admin-media-card__name">{item.name}</span>
        <span className="admin-media-card__src">{item.src}</span>
        <div className="admin-media-card__foot">
          <CopyPath value={item.src} />
          {deletable && (
            <form action={deleteMediaAction}>
              <input type="hidden" name="src" value={item.src} />
              <button
                type="submit"
                className="admin-button admin-button--small admin-button--danger"
                onClick={(event) => {
                  if (!window.confirm(`Delete ${item.src}? Sites using this image will show a broken image.`)) {
                    event.preventDefault();
                  }
                }}
              >
                Delete
              </button>
            </form>
          )}
        </div>
      </div>
    </article>
  );
}
