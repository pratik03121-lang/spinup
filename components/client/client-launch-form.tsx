"use client";

import { useActionState, useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { submitClientLaunchAction, uploadClientImageAction } from "@/app/client/actions";
import type { ClientActionState, ClientLaunchSubmission } from "@/lib/client/types";
import type { SiteSection } from "@/lib/sites/types";

const initial: ClientActionState = { ok: false };

function sectionTypeLabel(type: SiteSection["type"]): string {
  return type.replaceAll("_", " ");
}

function ClientImageField({
  section,
  index,
  saved,
  onUploadState,
}: {
  section: SiteSection;
  index: number;
  saved?: ClientLaunchSubmission["sections"][number];
  onUploadState: (sectionId: string, uploading: boolean) => void;
}) {
  const [image, setImage] = useState(saved?.image ?? (section.type === "gallery" ? "" : section.image ?? ""));
  const [imageAlt, setImageAlt] = useState(saved?.imageAlt ?? section.imageAlt ?? "");
  const [uploadMessage, setUploadMessage] = useState("");
  const [uploadError, setUploadError] = useState(false);
  const [uploading, startTransition] = useTransition();

  function uploadFile(file?: File) {
    if (!file) return;
    const data = new FormData();
    data.set("file", file);
    setUploadMessage("");
    setUploadError(false);
    onUploadState(section.id, true);
    startTransition(async () => {
      try {
        const result = await uploadClientImageAction(initial, data);
        if (!result.ok || !result.message) {
          setUploadError(true);
          setUploadMessage(result.message ?? "Image upload failed.");
          return;
        }
        setImage(result.message);
        setUploadMessage("Image uploaded and attached.");
      } catch (error) {
        setUploadError(true);
        setUploadMessage(error instanceof Error ? error.message : "Image upload failed.");
      } finally {
        onUploadState(section.id, false);
      }
    });
  }

  return (
    <div className="client-upload-field">
      <input type="hidden" name={`section_image_${index}`} value={image} />
      <input type="hidden" name={`section_image_alt_${index}`} value={imageAlt} />
      {image && (
        <div className="client-upload-preview">
          <img src={image} alt="" />
          <span>{image}</span>
        </div>
      )}
      {section.type === "gallery" && (section.items ?? []).length > 0 && (
        <div className="client-upload-gallery" aria-label="Current gallery images">
          {(section.items ?? []).map((item) => <img key={item.id} src={item.src} alt={item.alt} />)}
          <span>A newly uploaded image will be added to this gallery.</span>
        </div>
      )}
      <label className="client-form-label" htmlFor={`section-image-file-${index}`}>
        Section image
      </label>
      <input
        id={`section-image-file-${index}`}
        type="file"
        accept="image/webp,image/avif,image/jpeg,image/png,image/svg+xml"
        disabled={uploading}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          uploadFile(file);
        }}
      />
      {section.type !== "gallery" && (
        <>
          <label className="client-form-label" htmlFor={`section-image-alt-${index}`}>Image description</label>
          <input
            id={`section-image-alt-${index}`}
            className="client-form-input"
            value={imageAlt}
            maxLength={300}
            onChange={(event) => setImageAlt(event.target.value)}
            placeholder="Describe the image for accessibility"
          />
        </>
      )}
      {uploading && <span className="client-upload-message" role="status">Uploading image…</span>}
      {uploadMessage && <span className={`client-upload-message${uploadError ? " is-error" : ""}`} role={uploadError ? "alert" : "status"}>{uploadMessage}</span>}
    </div>
  );
}

export function ClientLaunchForm({
  sections,
  submission,
}: {
  sections: SiteSection[];
  submission: ClientLaunchSubmission | null;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(submitClientLaunchAction, initial);
  const [uploadingSections, setUploadingSections] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (state.ok) router.push("/client");
  }, [router, state.ok]);

  function setImageUploading(sectionId: string, uploading: boolean) {
    setUploadingSections((current) => {
      const next = new Set(current);
      if (uploading) next.add(sectionId);
      else next.delete(sectionId);
      return next;
    });
  }

  return (
    <form action={action} className="client-launch-form">
      <p className="client-workspace-hint">
        Your content is saved for admin review. It will not go live until the administrator approves and publishes it.
      </p>
      {sections.map((section, index) => {
        const saved = submission?.sections.find((entry) => entry.sectionId === section.id);
        const initialTitle = saved?.title ?? section.title ?? "";
        const initialBody = saved?.body ?? (section.body ?? []).join("\n");
        const hasButtons = section.type === "hero" || section.type === "cta" || section.primaryLabel || section.secondaryLabel;
        return (
          <fieldset className="client-launch-section" key={section.id}>
            <legend>
              <span>{String(index + 1).padStart(2, "0")}</span>
              {section.title || sectionTypeLabel(section.type)}
            </legend>
            <p className="client-launch-section__type">Theme section · {sectionTypeLabel(section.type)}</p>
            <label className="client-form-label" htmlFor={`section-title-${index}`}>Section heading</label>
            <input
              id={`section-title-${index}`}
              className="client-form-input"
              name={`section_title_${index}`}
              maxLength={160}
              defaultValue={initialTitle}
            />
            <label className="client-form-label" htmlFor={`section-body-${index}`}>Content</label>
            <textarea
              id={`section-body-${index}`}
              className="client-form-input client-form-textarea"
              name={`section_body_${index}`}
              rows={4}
              maxLength={5000}
              defaultValue={initialBody}
              placeholder="Add clear, accurate content for this section."
            />
            {(section.type === "hero" || section.type === "text" || section.type === "gallery") && (
              <ClientImageField section={section} index={index} saved={saved} onUploadState={setImageUploading} />
            )}
            {hasButtons && (
              <div className="client-launch-cta-fields">
                <div>
                  <label className="client-form-label" htmlFor={`section-primary-${index}`}>Primary button text</label>
                  <input
                    id={`section-primary-${index}`}
                    className="client-form-input"
                    name={`section_primary_${index}`}
                    maxLength={80}
                    defaultValue={saved?.primaryLabel ?? section.primaryLabel ?? ""}
                  />
                </div>
                <div>
                  <label className="client-form-label" htmlFor={`section-secondary-${index}`}>Secondary button text</label>
                  <input
                    id={`section-secondary-${index}`}
                    className="client-form-input"
                    name={`section_secondary_${index}`}
                    maxLength={80}
                    defaultValue={saved?.secondaryLabel ?? section.secondaryLabel ?? ""}
                  />
                </div>
              </div>
            )}
          </fieldset>
        );
      })}
      {state.message && (
        <p className={`client-form-status${state.ok ? " is-success" : " is-error"}`} role={state.ok ? "status" : "alert"}>
          {state.message}
        </p>
      )}
      <div className="client-launch-form__footer">
        <button type="button" className="client-secondary-button" onClick={() => router.push("/client")}>
          Back to dashboard
        </button>
        <button type="submit" className="client-welcome__continue" disabled={pending || uploadingSections.size > 0}>
          {pending ? "Submitting…" : uploadingSections.size > 0 ? "Wait for images to finish" : "Submit content for launch review"}
        </button>
      </div>
    </form>
  );
}
