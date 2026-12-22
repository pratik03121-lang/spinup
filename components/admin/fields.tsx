"use client";

import { useFormStatus } from "react-dom";
import { useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { uploadMediaAction } from "@/app/admin/actions";
import type { ActionState } from "@/app/admin/actions";
import type { MediaItem } from "@/lib/sites/store";
import type { SiteImage } from "@/lib/sites/types";

export function FormStatus({ state }: { state: ActionState }) {
  if (!state.message) return null;
  return (
    <p
      className={`admin-alert ${state.ok ? "admin-alert--success" : "admin-alert--error"}`}
      role={state.ok ? "status" : "alert"}
    >
      {state.message}
    </p>
  );
}

export function SubmitButton({
  children,
  className = "admin-button admin-button--primary",
  pendingLabel = "Saving…",
}: {
  children: ReactNode;
  className?: string;
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? pendingLabel : children}
    </button>
  );
}

export function AdminField({
  label,
  hint,
  children,
  wide,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <label className={`admin-field${wide ? " admin-field--wide" : ""}`}>
      <span className="admin-label">{label}</span>
      {children}
      {hint && <span className="admin-field__hint">{hint}</span>}
    </label>
  );
}

function IndividualImageUploader({
  label,
  onUploaded,
}: {
  label: string;
  onUploaded: (src: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    const data = new FormData();
    data.set("file", file);
    setUploading(true);
    setStatus(null);

    try {
      const result = await uploadMediaAction({ ok: false }, data);
      if (!result.ok || !result.message) {
        setStatus({ ok: false, message: result.message ?? "Image upload failed." });
        return;
      }
      if (!result.message.startsWith("/uploads/")) {
        setStatus({ ok: false, message: "The upload did not return a valid image path." });
        return;
      }
      onUploaded(result.message);
      setStatus({ ok: true, message: "Image uploaded and selected." });
    } catch (error) {
      setStatus({
        ok: false,
        message: error instanceof Error ? error.message : "Image upload failed.",
      });
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="admin-image-upload">
      <button
        type="button"
        className="admin-button admin-button--small"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
      >
        {uploading ? "Uploading…" : label}
      </button>
      <input
        ref={inputRef}
        className="admin-image-upload__input"
        type="file"
        accept="image/webp,image/avif,image/jpeg,image/png,image/svg+xml"
        aria-label={`${label} file`}
        onChange={handleFileChange}
        disabled={uploading}
      />
      {status && (
        <span
          className={`admin-image-upload__status${status.ok ? " is-success" : " is-error"}`}
          role={status.ok ? "status" : "alert"}
        >
          {status.message}
        </span>
      )}
    </div>
  );
}

export function LinesField({
  label,
  value,
  onChange,
  rows = 4,
  hint,
}: {
  label: string;
  value: string[];
  onChange: (next: string[]) => void;
  rows?: number;
  hint?: string;
}) {
  return (
    <AdminField label={label} hint={hint ?? "One paragraph per line."} wide>
      <textarea
        className="admin-input admin-textarea"
        rows={rows}
        value={value.join("\n")}
        onChange={(event) => onChange(event.target.value.split("\n"))}
        onBlur={(event) => onChange(event.target.value.split("\n").map(line => line.trim()).filter(Boolean))}
      />
    </AdminField>
  );
}

export function ImageSelect({
  label,
  value,
  onChange,
  media,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  media: MediaItem[];
  hint?: string;
}) {
  const item = media.find((entry) => entry.src === value);
  return (
    <div className="admin-field admin-field--wide">
      <span className="admin-label">{label}</span>
      <div className="admin-image-select">
        <div className="admin-image-select__preview">
          {value ? <img src={value} alt="" /> : <span>No image</span>}
        </div>
        <div className="admin-image-select__controls">
          <select
            className="admin-input"
            aria-label={`${label} — media library`}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          >
            <option value="">Choose an image…</option>
            {value && !media.some((entry) => entry.src === value) && (
              <option value={value}>Current selection</option>
            )}
            {media.map((entry) => (
              <option key={entry.src} value={entry.src}>
                {entry.group === "uploads" ? "Uploaded" : "Stock"} — {entry.name}
              </option>
            ))}
          </select>
          <input
            className="admin-input"
            aria-label={`${label} — path`}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="/images/photo.webp"
          />
          <IndividualImageUploader label="Upload image" onUploaded={onChange} />
          {item && <p className="admin-field__hint">{item.src}</p>}
        </div>
      </div>
      {hint && <span className="admin-field__hint">{hint}</span>}
    </div>
  );
}

export function GalleryField({
  value,
  onChange,
  media,
  label = "Gallery images",
}: {
  value: SiteImage[];
  onChange: (next: SiteImage[]) => void;
  media: MediaItem[];
  label?: string;
}) {
  const selected = new Set(value.map((image) => image.src));

  function add(src: string) {
    const item = media.find((entry) => entry.src === src);
    onChange([
      ...value,
      {
        id: `img_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
        src,
        alt: item ? `${item.name} at the venue` : "Venue photograph",
        caption: item?.name ?? "",
      },
    ]);
  }

  function update(index: number, patch: Partial<SiteImage>) {
    onChange(value.map((image, position) => (position === index ? { ...image, ...patch } : image)));
  }

  function remove(index: number) {
    onChange(value.filter((_, position) => position !== index));
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  return (
    <div className="admin-field admin-field--wide">
      <span className="admin-label">{label}</span>
      <div className="admin-gallery-field">
        {value.map((image, index) => (
          <div className="admin-gallery-row" key={image.id}>
            <div className="admin-gallery-row__thumb">
              <img src={image.src} alt="" />
            </div>
            <div className="admin-gallery-row__body">
              <select
                className="admin-input"
                aria-label={`Replace image ${index + 1}`}
                value={image.src}
                onChange={(event) => update(index, { src: event.target.value })}
              >
                {!media.some((item) => item.src === image.src) && (
                  <option value={image.src}>Current selection</option>
                )}
                {media.map((item) => (
                  <option key={item.src} value={item.src}>
                    {item.name}
                  </option>
                ))}
              </select>
              <input
                className="admin-input"
                value={image.src}
                onChange={(event) => update(index, { src: event.target.value })}
                aria-label={`Image ${index + 1} source`}
              />
              <IndividualImageUploader
                label="Replace with upload"
                onUploaded={(src) => update(index, { src })}
              />
              <input
                className="admin-input"
                value={image.alt}
                onChange={(event) => update(index, { alt: event.target.value })}
                aria-label={`Image ${index + 1} alt text`}
                placeholder="Describe the image"
              />
              <input
                className="admin-input"
                value={image.caption}
                onChange={(event) => update(index, { caption: event.target.value })}
                aria-label={`Image ${index + 1} caption`}
                placeholder="Optional caption"
              />
            </div>
            <div className="admin-gallery-row__actions">
              <button
                type="button"
                className="admin-icon-button"
                onClick={() => move(index, -1)}
                aria-label="Move image up"
                disabled={index === 0}
              >
                ↑
              </button>
              <button
                type="button"
                className="admin-icon-button"
                onClick={() => move(index, 1)}
                aria-label="Move image down"
                disabled={index === value.length - 1}
              >
                ↓
              </button>
              <button
                type="button"
                className="admin-icon-button admin-icon-button--danger"
                onClick={() => remove(index)}
                aria-label="Remove image"
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>

      <IndividualImageUploader label="Upload gallery image" onUploaded={add} />

      <details className="admin-picker">
        <summary>Add from media library</summary>
        <div className="admin-picker__grid">
          {media.map((item) => (
            <button
              type="button"
              key={item.src}
              className={`admin-picker__item${selected.has(item.src) ? " is-selected" : ""}`}
              onClick={() => add(item.src)}
              title={item.name}
            >
              <img src={item.src} alt="" />
              <span>{item.name}</span>
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}
