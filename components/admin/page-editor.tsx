"use client";
import { SectionColors } from "./design-controls";

import { useActionState, useEffect, useState } from "react";
import { savePageAction, type ActionState } from "@/app/admin/actions";
import {
  AdminField,
  FormStatus,
  GalleryField,
  ImageSelect,
  LinesField,
  SubmitButton,
} from "@/components/admin/fields";
import type { MediaItem } from "@/lib/sites/store";
import type { SectionType, SiteImage, SitePage, SiteSection } from "@/lib/sites/types";
import type { SeoContext } from "@/lib/sites/page-seo";
import { PageSeo } from "./page-seo";
import { EffectControls } from "./effect-controls";

const initial: ActionState = { ok: false };

const SECTION_TYPES: SectionType[] = [
  "hero",
  "text",
  "gallery",
  "menu",
  "hours",
  "location",
  "faq",
  "cta",
  "contact",
  "reviews",
  "shop",
];

const SECTION_LABELS: Record<SectionType, string> = {
  hero: "Hero",
  text: "Text + image",
  gallery: "Gallery",
  menu: "Menu / products / services",
  hours: "Opening hours",
  location: "Location + map",
  faq: "FAQ",
  cta: "Call to action",
  contact: "Contact",
  reviews: "Review links",
  shop: "Shop (Pro)",
};

function makeSection(type: SectionType): SiteSection {
  return {
    id: `section_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
    type,
    eyebrow: SECTION_LABELS[type],
    title: "New section",
    body: ["Add the section copy here."],
  };
}

export function PageEditor({
  context,
  siteId,
  page: initialPage,
  media,
  previewHref,
  siteUpdatedAt,
}: {
  siteId: string;
  context: SeoContext;
  page: SitePage;
  media: MediaItem[];
  previewHref: string;
  siteUpdatedAt?: string;
}) {
  const { tokens } = context;
  const [state, action] = useActionState(savePageAction, initial);
  const [page, setPage] = useState<SitePage>(() => structuredClone(initialPage));
  const [newType, setNewType] = useState<SectionType>("text");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const [previewKey, setPreviewKey] = useState(0);
  const [draftNotice, setDraftNotice] = useState(false);
  const draftKey = `spinup-page-draft:${initialPage.id}`;

  // Restore a locally autosaved draft (never overwrites saved work silently).
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(draftKey);
      if (!stored || stored === JSON.stringify(initialPage)) return;
      const parsed = JSON.parse(stored) as SitePage;
      if (parsed?.id === initialPage.id && Array.isArray(parsed.sections)) {
        setPage(parsed);
        setDraftNotice(true);
      }
    } catch { /* storage unavailable — editor works without autosave */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try { window.localStorage.setItem(draftKey, JSON.stringify(page)); } catch { /* ignore */ }
  }, [page, draftKey]);

  useEffect(() => {
    if (state.ok) {
      try { window.localStorage.removeItem(draftKey); } catch { /* ignore */ }
      setDraftNotice(false);
    }
  }, [state.ok, draftKey]);

  function discardDraft() {
    try { window.localStorage.removeItem(draftKey); } catch { /* ignore */ }
    setPage(structuredClone(initialPage));
    setDraftNotice(false);
  }

  function dropSection(targetIndex: number) {
    if (dragIndex === null || dragIndex === targetIndex) return;
    const sections = [...page.sections];
    const [moved] = sections.splice(dragIndex, 1);
    sections.splice(targetIndex, 0, moved);
    update({ sections });
    setDragIndex(null);
  }

  function update(patch: Partial<SitePage>) {
    setPage((current) => ({ ...current, ...patch }));
  }

  function updateSection(index: number, patch: Partial<SiteSection>) {
    setPage((current) => ({
      ...current,
      sections: current.sections.map((section, position) =>
        position === index ? { ...section, ...patch } : section,
      ),
    }));
  }

  function moveSection(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= page.sections.length) return;
    const sections = [...page.sections];
    [sections[index], sections[target]] = [sections[target], sections[index]];
    update({ sections });
  }

  function removeSection(index: number) {
    if (page.sections.length <= 1) {
      window.alert("A page needs at least one section.");
      return;
    }
    update({ sections: page.sections.filter((_, position) => position !== index) });
  }

  return (
    <form action={action} className="admin-form">
      <input type="hidden" name="siteId" value={siteId} />
      <input type="hidden" name="pageId" value={page.id} />
      <input type="hidden" name="version" value={siteUpdatedAt ?? ""} />
      <input type="hidden" name="page" value={JSON.stringify(page)} />

      {draftNotice && (
        <p className="admin-alert admin-alert--info" role="status">
          A local autosaved draft from this browser was restored. Save the page to publish it, or{" "}
          <button type="button" className="admin-text-link" onClick={discardDraft}>discard the draft</button>{" "}
          and reload the saved version.
        </p>
      )}

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Live preview (saved content)</h2>
          <div className="admin-row-actions">
            <button type="button" className={`admin-button admin-button--small${previewMode === "desktop" ? " admin-button--primary" : ""}`} onClick={() => setPreviewMode("desktop")}>Desktop</button>
            <button type="button" className={`admin-button admin-button--small${previewMode === "mobile" ? " admin-button--primary" : ""}`} onClick={() => setPreviewMode("mobile")}>Mobile</button>
            <button type="button" className="admin-button admin-button--small" onClick={() => setPreviewKey((k) => k + 1)}>Refresh</button>
          </div>
        </div>
        <p className="admin-hint">Shows the last saved version. Save the page, then refresh to see changes.</p>
        <iframe
          key={previewKey}
          title="Page preview"
          src={previewHref}
          style={{ width: previewMode === "mobile" ? "390px" : "100%", maxWidth: "100%", height: "520px", border: "1px solid #ddd", borderRadius: "8px", background: "#fff" }}
        />
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Page settings</h2>
          <div className="admin-row-actions">
            <a href={previewHref} target="_blank" rel="noopener noreferrer" className="admin-button admin-button--small">
              Preview page ↗
            </a>
          </div>
        </div>
        <div className="admin-form__grid">
          <AdminField label="Page title">
            <input className="admin-input" value={page.title} onChange={(event) => update({ title: event.target.value })} />
          </AdminField>
          <AdminField label="Page slug" hint={page.slug === "home" ? "The home page slug is fixed." : "Lowercase words separated by hyphens."}>
            <input
              className="admin-input"
              value={page.slug}
              onChange={(event) => update({ slug: page.slug === "home" ? "home" : event.target.value })}
              readOnly={page.slug === "home"}
            />
          </AdminField>
          <label className="admin-check admin-check--boxed">
            <input type="checkbox" checked={page.showInNav} onChange={(event) => update({ showInNav: event.target.checked })} />
            Show this page in navigation
          </label>
        </div>
      </section>

      <PageSeo context={context} page={page} media={media} update={setPage} />
      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Sections</h2>
          <p>Reorder, remove or add blocks. Each block maps to a designed component.</p>
        </div>

        <div className="admin-section-list">
          {page.sections.map((section, index) => (
            <details
              className="admin-section"
              key={section.id}
              open={index === 0}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => { event.preventDefault(); dropSection(index); }}
            >
              <summary
                className="admin-section__summary"
                draggable
                onDragStart={(event) => { setDragIndex(index); event.dataTransfer.effectAllowed = "move"; }}
                onDragEnd={() => setDragIndex(null)}
                title="Drag to reorder (or use the ↑ ↓ buttons)"
              >
                <span className="admin-section__index">{String(index + 1).padStart(2, "0")}</span>
                <span className="admin-section__type">{SECTION_LABELS[section.type]}</span>
                <span className="admin-section__title">{section.label || section.title || section.eyebrow || "Untitled section"}{section.hidden ? " (hidden)" : ""}</span>
                <span className="admin-section__controls" onClick={(event) => event.preventDefault()}>
                  <button type="button" className="admin-text-link" onClick={() => updateSection(index,{hidden:!section.hidden})}>{section.hidden ? "Show" : "Hide"}</button>
                  <button type="button" className="admin-text-link" onClick={() => {
                    const sections = [...page.sections];
                    sections.splice(index+1,0,{...structuredClone(section),id:makeSection(section.type).id});
                    update({sections});
                  }}>Copy</button>
                  <button type="button" className="admin-icon-button" onClick={() => moveSection(index, -1)} disabled={index === 0} aria-label="Move section up">↑</button>
                  <button type="button" className="admin-icon-button" onClick={() => moveSection(index, 1)} disabled={index === page.sections.length - 1} aria-label="Move section down">↓</button>
                  <button type="button" className="admin-icon-button admin-icon-button--danger" onClick={() => removeSection(index)} aria-label="Remove section">×</button>
                </span>
              </summary>

              <div className="admin-section__body">
                <div className="admin-form__grid">
                  <AdminField label="Section type">
                    <select
                      className="admin-input"
                      value={section.type}
                      onChange={(event) => updateSection(index, { type: event.target.value as SectionType })}
                    >
                      {SECTION_TYPES.map((type) => (
                        <option key={type} value={type}>{SECTION_LABELS[type]}</option>
                      ))}
                    </select>
                  </AdminField>
                  <AdminField label="Admin label" hint="Shown only in this editor, never on the public page.">
                    <input className="admin-input" value={section.label ?? ""} onChange={(event) => updateSection(index, { label: event.target.value })} />
                  </AdminField>
                  <AdminField label="Eyebrow">
                    <input className="admin-input" value={section.eyebrow ?? ""} onChange={(event) => updateSection(index, { eyebrow: event.target.value })} />
                  </AdminField>
                  <AdminField label="Title">
                    <input className="admin-input" value={section.title ?? ""} onChange={(event) => updateSection(index, { title: event.target.value })} />
                  </AdminField>
                  <AdminField label="Emphasised line" hint="Rendered in italics beneath the title.">
                    <input className="admin-input" value={section.emphasis ?? ""} onChange={(event) => updateSection(index, { emphasis: event.target.value })} />
                  </AdminField>
                </div>

                <LinesField
                  label="Body paragraphs"
                  value={section.body ?? []}
                  onChange={(body) => updateSection(index, { body })}
                  rows={4}
                />

                {section.type === "hero" && <AdminField label="Hero treatment">
                  <select className="admin-input" value={section.heroStyle ?? ""}
                    onChange={e => updateSection(index, { heroStyle: (e.target.value || undefined) as SiteSection["heroStyle"] })}>
                    <option value="">Theme ({tokens.heroStyle})</option>
                    <option value="full">Full image</option>
                    <option value="split">Split</option>
                    <option value="minimal">Minimal · no photo</option>
                  </select>
                </AdminField>}
                {["hero", "text", "cta"].includes(section.type) && <ImageSelect
                  label="Section image"
                  hint={section.type === "hero" ? "Clear to use the theme cover or business photo." : undefined}
                  value={section.image ?? ""}
                  onChange={(image) => updateSection(index, { image })}
                  media={media}
                />}
                {section.type === "hero" && <GalleryField
                  label="Rotating hero banner images"
                  value={section.items ?? []}
                  onChange={(items) => updateSection(index, { items })}
                  media={media}
                />}
                {section.type === "hero" && <p className="admin-hint">
                  Add two or more images to customize the banner. Tier 2.0 and 3.0 previews rotate images every 5 seconds; if no images are selected, the business photos are used when available.
                </p>}

                <div className="admin-form__grid">
                  {["hero", "text", "cta"].includes(section.type) && <AdminField label="Image alt text" wide
                    hint={section.image && !section.imageAlt?.trim() && !section.decorativeImage ? "Alt text is required when an image is set — describe the photo, or tick Decorative image below." : undefined}>
                    <input className="admin-input" value={section.imageAlt ?? ""} onChange={(event) => updateSection(index, { imageAlt: event.target.value })} />
                  </AdminField>}
                  {["hero", "text", "cta"].includes(section.type) && (
                    <label className="admin-check">
                      <input type="checkbox" checked={section.decorativeImage ?? false} onChange={(event) => updateSection(index, { decorativeImage: event.target.checked })} />
                      Decorative image (intentionally no alt text)
                    </label>
                  )}
                  {section.type === "text" && <AdminField label="Layout">
                    <select className="admin-input" value={section.layout ?? "image-right"} onChange={(event) => updateSection(index, { layout: event.target.value as SiteSection["layout"] })}>
                      <option value="image-right">Image right</option>
                      <option value="image-left">Image left</option>
                      <option value="centered">Centered</option>
                    </select>
                  </AdminField>}
                  {section.type === "menu" && <AdminField label="Note">
                    <input className="admin-input" value={section.note ?? ""} onChange={(event) => updateSection(index, { note: event.target.value })} />
                  </AdminField>}
                </div>

                <SectionColors tokens={tokens} value={section.palette} change={palette => updateSection(index, { palette })} />
                <details className="admin-panel">
                  <summary>Animation, image focus &amp; sizing</summary>
                  <EffectControls value={section.effects} inherited={tokens.effects ?? {}}
                    onChange={effects => updateSection(index, { effects })} />
                </details>
                {["hero", "text", "cta"].includes(section.type) && <div className="admin-form__grid">
                  <AdminField label="Primary button label">
                    <input className="admin-input" value={section.primaryLabel ?? ""} onChange={(event) => updateSection(index, { primaryLabel: event.target.value })} />
                  </AdminField>
                  <AdminField label="Primary button link" hint="Use @contact, @catalog or @directions for linked business details. Leave the label blank to inherit it.">
                    <input className="admin-input" value={section.primaryHref ?? ""} onChange={(event) => updateSection(index, { primaryHref: event.target.value })} placeholder="/menu or https://…" />
                  </AdminField>
                  <AdminField label="Secondary button label">
                    <input className="admin-input" value={section.secondaryLabel ?? ""} onChange={(event) => updateSection(index, { secondaryLabel: event.target.value })} />
                  </AdminField>
                  <AdminField label="Secondary button link">
                    <input className="admin-input" value={section.secondaryHref ?? ""} onChange={(event) => updateSection(index, { secondaryHref: event.target.value })} placeholder="https://maps…" />
                  </AdminField>
                </div>}

                {section.type === "gallery" && (
                  <GalleryField
                    label="Gallery images for this section"
                    value={section.items ?? []}
                    onChange={(items: SiteImage[]) => updateSection(index, { items })}
                    media={media}
                  />
                )}

                {(section.type === "menu" ||
                  section.type === "hours" ||
                  section.type === "location" ||
                  section.type === "faq" ||
                  section.type === "contact" ||
                  section.type === "reviews") && (
                  <p className="admin-hint">
                    This block uses the business record for its content. Edit the catalog,
                    hours, address, FAQs, contact details or review links in the Business
                    tab. Only the heading and intro copy are controlled here.
                  </p>
                )}
              </div>
            </details>
          ))}
        </div>

        <div className="admin-add-section">
          <select className="admin-input" value={newType} onChange={(event) => setNewType(event.target.value as SectionType)}>
            {SECTION_TYPES.map((type) => (
              <option key={type} value={type}>{SECTION_LABELS[type]}</option>
            ))}
          </select>
          <button
            type="button"
            className="admin-button"
            onClick={() => update({ sections: [...page.sections, makeSection(newType)] })}
          >
            Add section
          </button>
        </div>
      </section>

      <div className="admin-form__footer">
        <FormStatus state={state} />
        <SubmitButton>Save page</SubmitButton>
      </div>
    </form>
  );
}
