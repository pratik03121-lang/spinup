"use client";

import { useState } from "react";
import { saveSiteSeo, suggestSeo } from "@/app/admin/seo-actions";
import { audit, changeAlt, pagePhotos, type SeoContext } from "@/lib/sites/page-seo";
import { planFor } from "@/lib/sites/plans";
import type { SitePage } from "@/lib/sites/types";
import type { MediaItem } from "@/lib/sites/store";
import { AdminField, ImageSelect } from "./fields";

type Proposal = Awaited<ReturnType<typeof suggestSeo>>;
type Props = { context: SeoContext; media: MediaItem[] };

function apply(page: SitePage, { draft }: Proposal) {
  let next: SitePage = {
    ...page, seoTitle: draft.title, seoDescription: draft.description,
    seo: { ...page.seo, focus: page.seo?.focus || draft.focus, answer: page.seo?.answer || draft.answer },
  };
  for (const image of draft.alts) next = changeAlt(next, image.key, image.alt);
  return next;
}

function useSuggestions(context: SeoContext) {
  const [drafts, setDrafts] = useState<Record<string, Proposal>>({});
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  async function generate(pages: SitePage[]) {
    setError("");
    for (const [index, page] of pages.entries()) {
      setProgress(`Drafting ${index + 1} of ${pages.length} · ${page.title}`);
      try {
        const result = await suggestSeo(context.site.id, page);
        setDrafts(prev => ({ ...prev, [page.id]: result }));
      } catch {
        setError(`Could not draft ${page.title}. Check page fields and sign-in.`);
      }
    }
    setProgress("");
  }
  function dismiss(id: string) {
    setDrafts(prev => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }
  return { drafts, generate, dismiss, progress, error };
}

function Notice({ ai, geo, planName }: { ai: boolean; geo: boolean; planName: string }) {
  return <><p className="admin-hint">{ai
    ? "Generate with OpenAI using page copy, business details and image descriptions. Photos are not sent."
    : "Local drafts use your page and business details. Set OPENAI_API_KEY on the server for AI suggestions."}
    {" "}Review wording and image accuracy before saving.</p>
    {!geo && <p className="admin-hint">GEO answer blocks are not included in the {planName} plan. Existing answers are kept but hidden until the plan is upgraded.</p>}
  </>;
}

function Fields({ context, media, page, pages, update, suggestions }: Props & {
  page: SitePage; pages: SitePage[]; update: (page: SitePage) => void;
  suggestions: ReturnType<typeof useSuggestions>;
}) {
  const { site, tokens, base, ai } = context;
  const plan = planFor(site);
  const aiEnabled = ai && plan.aiSeo;
  const { drafts, generate, dismiss, progress } = suggestions;
  const proposal = drafts[page.id];
  const seo = page.seo ?? {};
  const set = (patch: SitePage["seo"]) => update({ ...page, seo: { ...seo, ...patch } });
  const photos = pagePhotos(site, page, tokens);
  const issues = audit(page, pages, photos);
  const url = `${base}/${page.slug === "home" ? "" : page.slug}`;
  return <div className="admin-form">
    <div className="admin-form__head">
      <h3>On-page SEO · {page.title}</h3>
      <button type="button" className="admin-button" disabled={!!progress} onClick={() => generate([page])}>
        {aiEnabled ? "Generate AI suggestions" : "Generate local draft"}
      </button>
    </div>
    {proposal && <div className="seo-proposal">
      <strong>{proposal.source} · {proposal.draft.focus}</strong>
      <h4>{proposal.draft.title}</h4>
      <p>{proposal.draft.description}</p>
      <p><strong>GEO answer:</strong> {proposal.draft.answer}</p>
      <p className="admin-hint">Use draft fills an empty answer. Enable display below to publish it.</p>
      {proposal.draft.alts.map((entry, i) => <p key={i}>Alt · {photos.find(p => p.key === entry.key)?.src}: {entry.alt}</p>)}
      <div className="admin-row-actions">
        <button type="button" className="admin-button" onClick={() => set({ answer: proposal.draft.answer })}>Use answer only</button>
        <button type="button" className="admin-button admin-button--primary" onClick={() => {
          update(apply(page, proposal)); dismiss(page.id);
        }}>Use draft</button>
        <button type="button" className="admin-button" onClick={() => dismiss(page.id)}>Dismiss</button>
      </div>
    </div>}
    <div className="admin-form__grid">
      <AdminField label="Focus keyphrase" hint="Used for suggestions and checks, not a public meta tag." wide>
        <input className="admin-input" maxLength={120} value={seo.focus ?? ""} onChange={e => set({ focus: e.target.value })} />
      </AdminField>
      <AdminField label="Meta title" hint={`${page.seoTitle.length}/80 characters`} wide>
        <input className="admin-input" minLength={10} maxLength={80} required value={page.seoTitle}
          onChange={e => update({ ...page, seoTitle: e.target.value })} />
      </AdminField>
      <AdminField label="Meta description" hint={`${page.seoDescription.length}/180 characters`} wide>
        <textarea className="admin-input admin-textarea" rows={3} minLength={40} maxLength={180} required
          value={page.seoDescription} onChange={e => update({ ...page, seoDescription: e.target.value })} />
      </AdminField>
    </div>
    <div className="seo-snippet">
      <small>Search preview · {seo.canonical || url}</small>
      <strong>{page.seoTitle}</strong>
      <p>{page.seoDescription}</p>
    </div>
    <div className="admin-hint">
      <strong>{issues.length ? "On-page checks" : "No issues found in basic checks"}</strong>
      {issues.map(issue => <div key={issue}>• {issue}</div>)}
    </div>
    <details className="seo-details">
      <summary>On-page headings, GEO &amp; AEO</summary>
      <p className="admin-hint">Use a short answer grounded in real business information. When enabled, the answer and source appear above the forms and in WebPage JSON-LD.</p>
      <div className="admin-form__grid">
        {page.sections.filter(s => s.type === "hero").map(hero => <div key={hero.id} className="admin-field--wide admin-form__grid">
          {(["title", "emphasis"] as const).map(key => <AdminField key={key} label={key === "title" ? "H1 heading" : "H1 emphasized text"}>
            <input className="admin-input" value={hero[key] ?? ""} onChange={e => update({ ...page, sections: page.sections.map(s =>
              s.id === hero.id ? { ...s, [key]: e.target.value } : s) })} />
          </AdminField>)}
        </div>)}
        <AdminField label="Page schema">
          <select className="admin-input" value={seo.pageType ?? ""} onChange={e => set({ pageType: (e.target.value || undefined) as typeof seo.pageType })}>
            <option value="">Automatic</option>
            {["WebPage", "AboutPage", "ContactPage", "CollectionPage"].map(type => <option key={type}>{type}</option>)}
          </select>
        </AdminField>
        <AdminField label="Target audience" hint="For AI drafting only.">
          <input className="admin-input" maxLength={150} value={seo.audience ?? ""} onChange={e => set({ audience: e.target.value })} />
        </AdminField>
        <AdminField label="Customer question or answer heading" wide>
          <input className="admin-input" maxLength={160} disabled={!plan.geoAnswers} value={seo.answerHeading ?? ""} onChange={e => set({ answerHeading: e.target.value })} />
        </AdminField>
        <AdminField label="GEO / AEO answer" wide>
          <textarea rows={4} disabled={!plan.geoAnswers} className="admin-input admin-textarea" maxLength={700} value={seo.answer ?? ""} onChange={e => set({ answer: e.target.value })} />
        </AdminField>
        <AdminField label="Verified source URL">
          <input className="admin-input" type="url" disabled={!plan.geoAnswers} maxLength={2048} value={seo.sourceUrl ?? ""} onChange={e => set({ sourceUrl: e.target.value })} />
        </AdminField>
        <AdminField label="Source link text">
          <input className="admin-input" maxLength={150} disabled={!plan.geoAnswers} value={seo.sourceTitle ?? ""} onChange={e => set({ sourceTitle: e.target.value })} />
        </AdminField>
        <label className="admin-check admin-field--wide"><input type="checkbox" disabled={!plan.geoAnswers} checked={!!seo.showAnswer} onChange={e => set({ showAnswer: e.target.checked })} />
          Show verified answer on this page</label>
        {!plan.geoAnswers && <p className="admin-hint admin-field--wide">Upgrade to Growth or above to publish GEO answer blocks.</p>}
      </div>
    </details>
    <details className="seo-details">
      <summary>Social sharing &amp; indexing</summary>
      <div className="admin-form__grid">
        <AdminField label="Social title" wide>
          <input className="admin-input" maxLength={100} placeholder={page.seoTitle} value={seo.socialTitle ?? ""}
            onChange={e => set({ socialTitle: e.target.value })} />
        </AdminField>
        <AdminField label="Social description" wide>
          <textarea className="admin-input admin-textarea" maxLength={240} placeholder={page.seoDescription}
            value={seo.socialDescription ?? ""} onChange={e => set({ socialDescription: e.target.value })} />
        </AdminField>
        <ImageSelect label="Open Graph & X image" media={media} value={seo.image ?? ""}
          hint="Leave empty to use the site's social image. Edit its alt text below."
          onChange={image => set({ image, imageAlt: undefined })} />
        <AdminField label="Canonical URL" hint="Optional override for published pages. Leave blank for the automatic URL." wide>
          <input className="admin-input" type="url" maxLength={2048} placeholder={url} value={seo.canonical ?? ""}
            onChange={e => set({ canonical: e.target.value })} />
        </AdminField>
        <label className="admin-check"><input type="checkbox" checked={!!seo.noIndex} onChange={e => set({ noIndex: e.target.checked })} /> Noindex · exclude from search and sitemap</label>
        <label className="admin-check"><input type="checkbox" checked={!!seo.noFollow} onChange={e => set({ noFollow: e.target.checked })} /> Nofollow · don’t follow links</label>
      </div>
    </details>
    <details className="seo-details">
      <summary>Image alt text · {photos.length} including social image</summary>
      <p className="admin-hint">Describe the visible subject, without stuffing keywords. Use at least three characters for gallery descriptions.</p>
      {photos.map(photo => <div className="seo-photo" key={photo.key}>
        <img loading="lazy" src={photo.src} alt="" />
        <AdminField label={`${photo.label} · ${photo.src.split("/").pop()}`}>
          <input className="admin-input" maxLength={300} value={photo.alt}
            onChange={e => update(changeAlt(page, photo.key, e.target.value))} />
        </AdminField>
      </div>)}
    </details>
  </div>;
}

export function PageSeo({ context, page, media, update }: Props & { page: SitePage; update: (page: SitePage) => void }) {
  const suggestions = useSuggestions(context);
  const plan = planFor(context.site);
  return <section id="seo" className="admin-form__section">
    <h2>SEO, AI, GEO &amp; AEO</h2>
    <Notice ai={context.ai && plan.aiSeo} geo={plan.geoAnswers} planName={plan.name} />
    <p role="status">{suggestions.progress || suggestions.error}</p>
    <Fields context={context} page={page} pages={context.site.pages} media={media} update={update} suggestions={suggestions} />
  </section>;
}

export function SiteSeo({ context, media }: Props) {
  const [pages, setPages] = useState(context.site.pages);
  const [version, setVersion] = useState(context.site.updatedAt);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const suggestions = useSuggestions(context);
  const plan = planFor(context.site);
  const aiEnabled = context.ai && plan.aiSeo;
  const { drafts, generate, dismiss, progress, error } = suggestions;
  const count = Object.keys(drafts).length;
  const busy = saving || !!progress;
  async function save() {
    setSaving(true);
    try {
      const result = await saveSiteSeo(context.site.id, version, pages);
      if (result.version) setVersion(result.version);
      setMessage(result.message);
    } catch { setMessage("Unable to save. Check your session and reload if the site changed."); }
    finally { setSaving(false); }
  }
  return <div className="admin-form">
    <section className="admin-form__section">
      <div className="admin-form__head"><h2>SEO, AI, GEO &amp; AEO</h2><span>{pages.length} pages</span></div>
      <details className="seo-details">
        <summary>Local SEO &amp; discovery checklist</summary>
        <p>{context.site.business.name} · {context.site.business.schemaType} · {context.site.business.address.city}, {context.site.business.address.region}</p>
        <ul>
          <li>{context.site.business.verified ? "Business verification confirmed by editor" : "Review coordinates, directions, address and hours"}</li>
          <li>{context.site.business.serviceAreas?.length ? context.site.business.serviceAreas.join(", ") : "Add service areas if applicable"}</li>
          <li>{context.site.business.faqs.length} FAQs · {context.site.business.socials.length} official social profiles · {context.site.business.images.length} gallery photos</li>
          <li>{pages.filter(p => p.seo?.answer?.trim() && p.seo.showAnswer).length} of {pages.length} pages display a GEO answer</li>
          <li>{pages.filter(p => p.seo?.noIndex).length} pages marked noindex · {context.site.status === "published" ? "Published site" : "All draft and archived pages are noindex"}</li>
        </ul>
        <a className="admin-text-link" href="?tab=business">Edit business, maps, FAQs and service areas</a> · <a className="admin-text-link" href="?tab=settings">Search verification &amp; domains</a>
      </details>
      <Notice ai={aiEnabled} geo={plan.geoAnswers} planName={plan.name} />
      <div className="admin-actions">
        <button type="button" className="admin-button" disabled={busy} onClick={() => { setMessage(""); generate(pages); }}>
          {aiEnabled ? "Generate AI drafts for all pages" : "Generate local drafts for all pages"}
        </button>
        {count > 0 && <button type="button" className="admin-button" disabled={busy} onClick={() => {
          setPages(pages.map(page => drafts[page.id] ? apply(page, drafts[page.id]) : page));
          Object.keys(drafts).forEach(dismiss);
          setMessage("Drafts applied. Review changes, then save.");
        }}>Use all {count} drafts</button>}
      </div>
      <p className="admin-hint">Open a page to review its draft. Only applied edits are saved. Saving a published site updates it immediately.</p>
      <p role="status">{progress || error || message}</p>
    </section>
    {pages.map(page => {
      const issues = audit(page, pages, pagePhotos(context.site, page, context.tokens));
      return <details key={page.id} className="admin-panel seo-details">
        <summary>{page.title} · {issues.length ? `${issues.length} ${issues.length === 1 ? "check" : "checks"} to review` : "Checks passed"}
          {page.seo?.noIndex && " · Noindex"}{drafts[page.id] && " · Draft ready"}</summary>
        <fieldset className="seo-fields" disabled={busy}>
          <Fields context={context} page={page} pages={pages} media={media} suggestions={suggestions}
            update={next => { setMessage("Unsaved edits"); setPages(current => current.map(p => p.id === next.id ? next : p)); }} />
        </fieldset>
      </details>;
    })}
    <div className="admin-form__footer">
      <span role="status">{saving ? "Saving…" : message}</span>
      <button type="button" className="admin-button admin-button--primary" disabled={busy} onClick={save}>Save SEO for all pages</button>
    </div>
  </div>;
}
