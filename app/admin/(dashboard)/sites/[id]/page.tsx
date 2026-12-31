import { layouts } from "@/lib/sites/layouts";
import { industryFor, industryKeys } from "@/lib/sites/industry";
import { applyIndustryLayout } from "@/app/admin/actions";
import { Deployment } from "@/components/admin/deployment";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { AddPageForm } from "@/components/admin/add-page-form";
import { BusinessForm } from "@/components/admin/business-form";
import { SiteSettingsForm } from "@/components/admin/site-settings-form";
import { SiteSeo } from "@/components/admin/page-seo";
import { SeoReportView } from "@/components/admin/seo-report";
import { SiteInbox } from "@/components/admin/site-inbox";
import { ClientLaunchPanel } from "@/components/admin/client-launch-panel";
import { SiteDemoToggle } from "@/components/admin/site-demo-toggle";
import { PublishChecklist } from "@/components/admin/publish-checklist";
import { DomainPanel } from "@/components/admin/domain-panel";
import { VersionHistory } from "@/components/admin/version-history";
import { SeoSnapshots } from "@/components/admin/seo-snapshots";
import { CommercePanel } from "@/components/admin/commerce-panel";
import { RankingsPanel } from "@/components/admin/rankings-panel";
import { readRankData } from "@/lib/sites/rank-history";
import { getServiceAccount, gscConfigured } from "@/lib/rank/gsc";
import { listSeoSnapshots } from "@/lib/sites/seo-history";
import { listVersions } from "@/lib/sites/history";
import { clientsForSite } from "@/lib/client/store";
import { readEmployeeAccounts } from "@/lib/employee/store";
import { ChatConfigForm } from "@/components/admin/chat-config-form";
import { defaultChatConfig } from "@/lib/chat/config";
import { defaultForms } from "@/lib/sites/forms";
import { requireAdmin } from "@/lib/admin/auth";
import { readInbox } from "@/lib/sites/store";
import { customizeSiteTheme, arrangePage } from "@/app/admin/actions";
import { deletePageAction, deleteSiteAction, duplicateSiteAction } from "@/app/admin/actions";
import { buildSeoReport } from "@/lib/sites/seo-report";
import { planFor } from "@/lib/sites/plans";
import {
  getSite,
  listMedia,
  readThemes,
  siteBaseUrl,
} from "@/lib/sites/store";
import { fontStack } from "@/lib/sites/theme";
import type { CSSProperties } from "react";
import type { Theme } from "@/lib/sites/types";

export const dynamic = "force-dynamic";

export const metadata = { title: "Site editor" };

const TABS = [
  { key: "settings", label: "Settings" },
  { key: "business", label: "Business" },
  { key: "pages", label: "Pages" },
  { key: "layout", label: "Industry layout & CTA" },
  { key: "seo", label: "SEO, AI, GEO & AEO" },
  { key: "report", label: "SEO report" },
  { key: "assistant", label: "Website assistant" },
  { key: "forms", label: "Forms & inbox" },
  { key: "deployment", label: "Deployment & Export" },
  { key: "theme", label: "Design" },
  { key: "history", label: "History" },
  { key: "commerce", label: "Commerce" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

function previewStyle(theme: Theme): CSSProperties {
  const t = theme.tokens;
  const radius =
    t.buttonStyle === "pill" ? "999px" : t.radius === "0px" ? "0px" : `calc(${t.radius} * 0.3)`;
  return {
    "--pv-bg": t.background,
    "--pv-surface": t.surface,
    "--pv-ink": t.ink,
    "--pv-muted": t.muted,
    "--pv-accent": t.accent,
    "--pv-accent-contrast": t.accentContrast,
    "--pv-dark": t.darkBackground,
    "--pv-dark-ink": t.darkInk,
    "--pv-border": t.border,
    "--pv-display": fontStack(t.displayFont),
    "--pv-body": fontStack(t.bodyFont),
    "--pv-weight": String(t.headingWeight),
    "--pv-tracking": t.letterSpacing,
    "--pv-button-radius": radius,
  } as CSSProperties;
}

export default async function SiteEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ result?: string; tab?: string | string[]; locked?: string | string[]; historyError?: string | string[]; domainError?: string | string[]; commerceError?: string | string[]; rankKeyword?: string | string[]; rankOk?: string | string[]; rankError?: string | string[] }>;
}) {
  const { id } = await params;
  await requireAdmin();
  const query = await searchParams;
  const requested = Array.isArray(query.tab) ? query.tab[0] : query.tab;
  const locked = Array.isArray(query.locked) ? query.locked[0] : query.locked;
  const tab: TabKey = TABS.some((entry) => entry.key === requested)
    ? (requested as TabKey)
    : "settings";

  const site = await getSite(id);
  if (!site) notFound();

  const [themes, media, clientAccounts] = await Promise.all([
    readThemes(),
    ["settings","business","seo"].includes(tab) ? listMedia() : Promise.resolve([]),
    clientsForSite(site.id),
  ]);
  const theme=themes.find(item=>item.id===site.themeId)??themes[0];

  const publicUrl =
    site.status === "published" && site.domains[0]
      ? siteBaseUrl(site)
      : `/sites/${site.slug}`;

  return (
    <div className="admin-page">
      <div className="admin-crumbs">
        <Link href="/admin/sites">Sites</Link>
        <span>/</span>
        <span>{site.business.name}</span>
      </div>

      <header className="admin-site-head">
        <div className="admin-site-head__main">
          <div className="admin-site-head__title">
            <h1>{site.business.name}</h1>
            <span className={`admin-pill admin-pill--${site.status}`}>{site.status}</span>
          </div>
          <div className="admin-site-head__meta">
            <span>{site.clientName}</span>
            <span>
              {site.domains.length > 0 ? site.domains.join(" · ") : "No domain mapped"}
            </span>
            <span>{theme.name} · {site.technology === "wordpress-acf" ? "WordPress + ACF · Design simulation" : "React / Next.js"}</span>
            <span>{planFor(site).name} plan</span>
            <span>{site.pages.length} pages</span>
          </div>
        </div>
        <div className="admin-site-head__actions">
          <Link href={`/admin/sites/${site.id}/analytics`} className="admin-button">Analytics</Link>
          <Link href={`/admin/sites/${site.id}/listings`} className="admin-button">Listings</Link>
          <Link href={`/admin/sites/${site.id}/reviews`} className="admin-button">Reviews</Link>
          <Link href={`/admin/clients/new?site=${encodeURIComponent(site.id)}`} className="admin-button">
            Create client login
          </Link>
          {publicUrl.startsWith("http") && (
            <Link href={`/sites/${site.slug}`} className="admin-button" target="_blank">Preview ↗</Link>
          )}
          <Link href={publicUrl} className="admin-button" target="_blank">
            {publicUrl.startsWith("http") ? "Open live site ↗" : "Preview ↗"}
          </Link>
          <form action={duplicateSiteAction}>
            <input type="hidden" name="siteId" value={site.id} />
            <button type="submit" className="admin-button">
              Duplicate
            </button>
          </form>
          <form action={deleteSiteAction}>
            <input type="hidden" name="siteId" value={site.id} />
            <ConfirmSubmit
              message={`Delete ${site.business.name}? This removes its pages, content and domain mapping. This cannot be undone.`}
              className="admin-button admin-button--danger"
            >
              Delete
            </ConfirmSubmit>
          </form>
        </div>
      </header>

      <nav className="admin-tabs" aria-label="Site editor sections">
        {TABS.map((entry) => (
          <a
            key={entry.key}
            href={`/admin/sites/${site.id}?tab=${entry.key}`}
            className={`admin-tab${tab === entry.key ? " is-active" : ""}`}
            aria-current={tab === entry.key ? "page" : undefined}
          >
            {entry.label}
          </a>
        ))}
      </nav>
      {tab === "assistant" && (
        <div className="admin-actions">
          <a className="admin-button admin-button--primary" href={`/admin/chat?site=${encodeURIComponent(site.id)}`}>
            Open live chat inbox
          </a>
        </div>
      )}

      {locked === "theme" && (
        <div className="admin-alert admin-alert--info" role="status" style={{ marginBottom: "1rem" }}>
          The {planFor(site).name} plan uses the shared theme. Change the plan under{" "}
          <Link href={`/admin/sites/${site.id}?tab=settings`}>Settings</Link> to Growth or above to create a
          custom copy.
        </div>
      )}

      <ClientLaunchPanel accounts={clientAccounts} siteStatus={site.status} />
      <SiteDemoToggle siteId={site.id} isDemo={site.isDemo} />

      {tab === "deployment" && <Deployment site={site} theme={theme} result={query.result}/>}
      {tab === "history" && <VersionHistory entityType="site" entityId={site.id} current={site} versions={await listVersions("site", site.id)} error={Array.isArray(query.historyError) ? query.historyError[0] : query.historyError} />}
      {tab === "commerce" && <CommercePanel site={site} error={Array.isArray(query.commerceError) ? query.commerceError[0] : query.commerceError} />}
      {tab === "layout" && <div className="admin-columns">
        <section className="admin-panel">
          <h2>Home page layout</h2>
          <p>{theme.name} · {industryFor(site.business.schemaType).name}</p>
          <p>Reorder existing sections without replacing text, images or links. Set business type under Business and change design in Settings.</p>
          <form action={applyIndustryLayout} className="admin-form">
            <input type="hidden" name="siteId" value={site.id}/>
            <input type="hidden" name="version" value={site.updatedAt}/>
            <fieldset disabled={site.status!=="draft"} className="admin-form">
              <legend>Choose a section order</legend>
              {industryKeys.map(key=><label key={key} className="admin-check">
                <input required name="layout" type="radio" value={key}/>
                <span><strong>{layouts[key].label}</strong><small className="admin-table__sub">Hero → {layouts[key].order.join(" → ")} → CTA</small></span>
              </label>)}
              <button className="admin-button admin-button--primary">Apply to draft</button>
            </fieldset>
            {site.status!=="draft" && <p>Only drafts can be rearranged here.</p>}
          </form>
        </section>
        <section className="admin-panel">
          <h2>Search visibility &amp; actions</h2>
          <p>Review each page before publishing. Verify answers against business facts and link to an authoritative source where available.</p>
          <nav className="admin-actions">
            <Link className="admin-button" href="?tab=settings#cta">Edit site CTA</Link>
            <Link className="admin-button" href="?tab=business">Location &amp; FAQs</Link>
            <Link className="admin-button" href="?tab=seo">SEO &amp; answers</Link>
            <Link className="admin-button" href="?tab=report">SEO report</Link>
          </nav>
          <ul className="admin-page-list">{site.pages.map(p=>{
            const answer=p.seo?.showAnswer && p.seo.answer?.trim();
            const active=p.sections.filter(s=>!s.hidden);
            const local=active.find(s=>s.type==="cta");
            return <li key={p.id} className="admin-page-row"><div>
              <Link className="admin-text-link" href={"/admin/sites/"+site.id+"/pages/"+p.id+"#seo"}>{p.title} ↗</Link>
              <p>{p.seoTitle}</p>
              <small>{p.seo?.noIndex?"Noindex":"Indexable when live"} · {p.seo?.focus || "Set focus keyword"} · {active.filter(s=>s.type==="hero").length} hero</small>
              <p>{answer?"Answer visible":p.seo?.answer?"Answer draft":"No answer"}{answer && p.seo?.sourceUrl?" · Source linked":""}
              {active.some(s=>s.type==="faq")?" · "+site.business.faqs.length+" FAQs":""} · {local?"Page CTA":p.sections.some(s=>s.type==="cta")?"CTA hidden":site.cta?.enabled===false?"CTA disabled":"Site CTA"}</p>
            </div></li>;
          })}</ul>
        </section>
      </div>}
      {tab === "settings" && (
        <>
          <PublishChecklist site={site} theme={theme} />
          <DomainPanel site={site} error={Array.isArray(query.domainError) ? query.domainError[0] : query.domainError} />
          <SiteSettingsForm site={site} themes={themes} media={media} />
        </>
      )}

      {tab === "business" && (
        <BusinessForm siteId={site.id} business={site.business} media={media} />
      )}

      {tab === "assistant" && <ChatConfigForm key={site.id} siteId={site.id} config={site.chat ?? defaultChatConfig} />}
      {tab === "forms" && <SiteInbox key={site.id} id={site.id} settings={site.forms ?? defaultForms} leads={await readInbox(site.id)} timezone={site.business.hours.timezone} employees={(await readEmployeeAccounts()).filter((e) => e.isActive).map((e) => ({ id: e.id, label: `${e.firstName} ${e.lastName} (${e.email})` }))} />}

      {tab === "seo" && (
        <SiteSeo key={site.id} media={media} context={{
          site, tokens: theme.tokens, base: siteBaseUrl(site), ai: !!process.env.OPENAI_API_KEY?.trim(),
        }} />
      )}

      {tab === "report" && (
        <>
          <RankingsPanel
            site={site}
            data={await readRankData(site.id)}
            configured={gscConfigured()}
            serviceEmail={getServiceAccount()?.email ?? null}
            selectedKeywordId={Array.isArray(query.rankKeyword) ? query.rankKeyword[0] : query.rankKeyword}
            okMsg={Array.isArray(query.rankOk) ? query.rankOk[0] : query.rankOk}
            errorMsg={Array.isArray(query.rankError) ? query.rankError[0] : query.rankError}
          />
          <SeoSnapshots siteId={site.id} snapshots={await listSeoSnapshots(site.id)} />
          <SeoReportView report={buildSeoReport(site, theme.tokens)} site={site} />
        </>
      )}

      {tab === "pages" && (
        <div className="admin-columns">
          <section className="admin-panel">
            <div className="admin-panel__head">
              <div>
                <h2>Pages</h2>
                <p>Edit page copy, metadata and section order.</p>
              </div>
            </div>
            <ul className="admin-page-list">
              {site.pages.map((page) => {
                const href = `/sites/${site.slug}${page.slug === "home" ? "" : `/${page.slug}`}`;
                return (
                  <li className="admin-page-row" key={page.id}>
                    <div className="admin-page-row__main">
                      <Link href={`/admin/sites/${site.id}/pages/${page.id}`}>{page.title}</Link>
                      <span className="admin-page-row__slug">/{page.slug === "home" ? "" : page.slug}</span>
                      {page.showInNav && page.slug !== "home" && (
                        <span className="admin-pill admin-pill--draft">In nav</span>
                      )}
                    </div>
                    <div className="admin-page-row__right">
                      <span className="admin-page-row__meta">{page.sections.length} sections</span>
                      <span className="admin-row-actions" style={{ display: "inline-flex", marginLeft: "0.6rem" }}>
                        <Link href={`/admin/sites/${site.id}/pages/${page.id}`} className="admin-text-link">
                          Edit
                        </Link>
                        <Link href={`/admin/sites/${site.id}/pages/${page.id}#seo`} className="admin-text-link">SEO</Link>
                        <a href={href} className="admin-text-link" target="_blank" rel="noopener noreferrer">
                          View
                        </a>
                        <form action={arrangePage} className="admin-actions">
                          <input type="hidden" name="siteId" value={site.id}/><input type="hidden" name="pageId" value={page.id}/>
                          <button className="admin-text-link" name="operation" value="up" aria-label="Move page up">↑</button>
                          <button className="admin-text-link" name="operation" value="down" aria-label="Move page down">↓</button>
                          <button className="admin-text-link" name="operation" value="copy" disabled={site.pages.length>=planFor(site).maxPages}>Copy</button>
                        </form>
                        {page.slug !== "home" && (
                          <form action={deletePageAction} style={{ display: "inline" }}>
                            <input type="hidden" name="siteId" value={site.id} />
                            <input type="hidden" name="pageId" value={page.id} />
                            <ConfirmSubmit
                              message={`Delete the ${page.title} page? This cannot be undone.`}
                              className="admin-text-link"
                              style={{ background: "none", border: 0, cursor: "pointer", padding: 0, font: "inherit", color: "#a33a2c" }}
                            >
                              Delete
                            </ConfirmSubmit>
                          </form>
                        )}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="admin-panel">
            <div className="admin-panel__head">
              <div>
                <h2>Add a page</h2>
                <p>A new page starts with a hero and contact details.</p>
              </div>
            </div>
            <AddPageForm siteId={site.id} />
          </section>
        </div>
      )}

      {tab === "theme" && (
        <div className="admin-columns">
          <section className="admin-panel">
            <div className="admin-panel__head">
              <div>
                <h2>{theme.name}</h2>
                <p>{theme.description}</p>
              </div>
              <Link href={`/admin/themes/${theme.id}`} className="admin-button">
                Edit theme
              </Link>
            </div>
            <div className="admin-theme-card__swatches" style={{ marginBottom: "0.9rem" }}>
              {[
                theme.tokens.background,
                theme.tokens.surface,
                theme.tokens.ink,
                theme.tokens.accent,
                theme.tokens.darkBackground,
              ].map((colour, index) => (
                <span key={index} style={{ background: colour }} />
              ))}
            </div>
            <dl className="admin-site-head__meta">
              <div>
                <strong>Layout:</strong> {theme.tokens.layout}
              </div>
              <div>
                <strong>Hero:</strong> {theme.tokens.heroStyle}
              </div>
              <div>
                <strong>Buttons:</strong> {theme.tokens.buttonStyle}
              </div>
              <div>
                <strong>Display:</strong> {theme.tokens.displayFont}
              </div>
              <div>
                <strong>Body:</strong> {theme.tokens.bodyFont}
              </div>
            </dl>
            <p className="admin-hint">
              Editing this theme updates every assigned site. For independent styling, create and assign a copy below.
            </p>
            {planFor(site).themeCustomization ? (
              <form action={customizeSiteTheme}>
                <input type="hidden" name="siteId" value={site.id} />
                <button className="admin-button admin-button--primary">Copy &amp; customize for this site</button>
              </form>
            ) : (
              <div className="admin-locked">
                <strong>Custom theme copies are not included in the {planFor(site).name} plan.</strong>
                <p>
                  Switch to Growth or above in{" "}
                  <Link href={`/admin/sites/${site.id}?tab=settings`} className="admin-text-link">
                    Settings
                  </Link>{" "}
                  to give this site independent colours, type and layout.
                </p>
              </div>
            )}
          </section>

          <div className="admin-preview" style={previewStyle(theme)} aria-label="Theme preview">
            <div className="admin-preview__top">
              <span className="admin-preview__brand">{site.business.name}</span>
              <span className="admin-preview__nav">
                <span>Menu</span>
                <span>About</span>
                <span>Visit</span>
              </span>
            </div>
            <div className="admin-preview__hero">
              <span className="admin-preview__kicker">
                {site.business.category} · {site.business.address.neighbourhood}
              </span>
              <p className="admin-preview__title">
                A room
                <em>with a point of view.</em>
              </p>
              <div className="admin-preview__buttons">
                <span className="admin-preview__button">{site.business.contact.reservationLabel}</span>
                <span className="admin-preview__button admin-preview__button--outline">See the menu</span>
              </div>
            </div>
            <div className="admin-preview__section">
              <h3>{site.business.tagline}</h3>
              <p>{site.business.shortDescription}</p>
            </div>
            <div className="admin-preview__foot">
              {site.business.name} · {site.business.address.neighbourhood}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
