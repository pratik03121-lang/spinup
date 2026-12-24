"use client";

import { useActionState, useState } from "react";
import { saveSiteSettingsAction, type ActionState } from "@/app/admin/actions";
import { AdminField, FormStatus, ImageSelect, SubmitButton } from "@/components/admin/fields";
import { resolveCta } from "@/lib/sites/cta";
import {
  paymentGatewayKeys,
  paymentGatewayLabels,
  planKeys,
  plans,
  themesForPlan,
  themeTierOf,
} from "@/lib/sites/plans";
import type { MediaItem } from "@/lib/sites/store";
import type { PlanKey, Site, Theme } from "@/lib/sites/types";
import { defaultLabels } from "@/lib/sites/labels";

const initial: ActionState = { ok: false };

export function SiteSettingsForm({
  site,
  themes,
  media,
}: {
  site: Site;
  themes: Theme[];
  media: MediaItem[];
}) {
  const [state, action] = useActionState(saveSiteSettingsAction, initial);
  const [status, setStatus] = useState(site.status);
  const [domains, setDomains] = useState(site.domains.join("\n"));
  const [ogImage, setOgImage] = useState(site.seo.ogImage);
  const [logo, setLogo] = useState(site.logo ?? "");
  const [plan, setPlan] = useState<PlanKey>(site.plan ?? "custom");
  const [selectedThemeId, setSelectedThemeId] = useState(site.themeId);
  const limits = plans[plan];
  const matchingThemes = themesForPlan(themes, plan);
  const themeOptions = matchingThemes.some((theme) => theme.id === selectedThemeId)
    ? matchingThemes
    : [
        ...themes.filter((theme) => theme.id === selectedThemeId),
        ...matchingThemes,
      ];
  const cta = resolveCta(site);

  return (
    <form action={action} className="admin-form">
      <input type="hidden" name="siteId" value={site.id} />
      <input type="hidden" name="ogImage" value={ogImage} />
      <input type="hidden" name="logo" value={logo} />

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Identity &amp; publishing</h2>
          <p>Client name is internal. Business name is public and appears across the site.</p>
        </div>
        <div className="admin-form__grid">
          <AdminField label="Client name">
            <input className="admin-input" name="clientName" defaultValue={site.clientName} required />
          </AdminField>
          <AdminField label="Site slug" hint="Used for the preview URL /sites/[slug].">
            <input className="admin-input" name="slug" defaultValue={site.slug} required pattern="[a-z0-9\-]+" />
          </AdminField>
          <AdminField label="Status">
            <select
              key={`status-${site.updatedAt}`}
              className="admin-input"
              name="status"
              value={status}
              onChange={(event) => setStatus(event.target.value as Site["status"])}
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </AdminField>
          <AdminField
            label="Theme"
            hint={site.themeLocked ? "Finalized for this client. Check the box below to change it." : `Themes matching ${limits.name}.`}
          >
            <select
              className="admin-input"
              name="themeId"
              value={selectedThemeId}
              onChange={(event) => setSelectedThemeId(event.target.value)}
            >
              {themeOptions.map((theme) => (
                <option key={theme.id} value={theme.id}>
                  {theme.name} ({themeTierOf(theme)}){theme.builtIn ? " · built-in" : ""}
                </option>
              ))}
            </select>
          </AdminField>
        </div>
        {site.themeLocked && (
          <label className="admin-check" style={{ marginTop: "0.75rem" }}>
            <input type="checkbox" name="unlockTheme" /> Allow changing the finalized theme assigned to this client
          </label>
        )}
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Domains</h2>
          <p>
            One hostname per line, without protocol or path. The first domain is the
            canonical origin for metadata, sitemap and JSON-LD.
          </p>
        </div>
        <AdminField label="Mapped hostnames" wide>
          <textarea
            className="admin-input admin-textarea"
            name="domains"
            rows={3}
            value={domains}
            onChange={(event) => setDomains(event.target.value)}
            placeholder={"venue.com\nwww.venue.com"}
          />
        </AdminField>
        <p className="admin-hint">
          Connect the domain to this server in your hosting and DNS settings and enable HTTPS.
          Publishing activates the mapping immediately. Drafts and archived sites use preview links only.
        </p>
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Plan &amp; feature limits</h2>
          <p>The plan is displayed to the client and enforced when adding pages, domains, theme copies and reports.</p>
        </div>
        <AdminField label="Client plan">
          <select
            className="admin-input"
            name="plan"
            value={plan}
            onChange={(event) => {
              const nextPlan = event.target.value as PlanKey;
              setPlan(nextPlan);
              const nextThemes = themesForPlan(themes, nextPlan);
              if (!site.themeLocked && nextThemes.length > 0 && !nextThemes.some((t) => t.id === selectedThemeId)) {
                setSelectedThemeId(nextThemes[0].id);
              }
            }}
          >
            {planKeys.map((key) => <option key={key} value={key}>{plans[key].name}</option>)}
          </select>
        </AdminField>
        <p className="admin-hint">{limits.description}</p>
        <ul className="admin-plan-list">
          <li>{limits.maxPages >= 1000 ? "Unlimited pages" : `Up to ${limits.maxPages} pages`}</li>
          <li>{limits.customDomains ? "Custom domain included" : "Preview URL only — no custom domain"}</li>
          <li>{limits.showcasePages ? "Multi-page service & product showcase" : "Basic 4-page local presence"}</li>
          <li>{limits.onlineStore ? "Online store & payment gateways enabled" : "No online checkout"}</li>
          <li>{limits.aiSeo ? "AI-assisted SEO drafts" : "Local SEO drafts only"}</li>
          <li>{limits.geoAnswers ? "GEO answer blocks" : "GEO answers locked"}</li>
          <li>{limits.themeCustomization ? "Independent theme customization" : "Shared theme only"}</li>
          <li>{limits.offPageReport ? "SEO report + off-page tracker" : "Basic on-page report only"}</li>
        </ul>
        {limits.onlineStore && (
          <div style={{ marginTop: "1rem", paddingTop: "1rem", borderTop: "1px solid var(--admin-line, #e2e8f1)" }}>
            <h3 style={{ fontSize: "0.95rem", margin: "0 0 0.5rem" }}>Online store &amp; payment gateways (3.0)</h3>
            <label className="admin-check">
              <input type="checkbox" name="storeEnabled" defaultChecked={site.store?.enabled ?? true} /> Enable online store features on this site
            </label>
            <div className="admin-form__grid" style={{ marginTop: "0.6rem" }}>
              <AdminField label="Currency">
                <input
                  className="admin-input"
                  name="storeCurrency"
                  maxLength={3}
                  defaultValue={site.store?.currency ?? "USD"}
                  placeholder="USD"
                />
              </AdminField>
              <AdminField label="Checkout note" wide>
                <input
                  className="admin-input"
                  name="storeCheckoutNote"
                  maxLength={300}
                  defaultValue={site.store?.checkoutNote ?? ""}
                  placeholder="Configure live payment gateway keys before accepting orders."
                />
              </AdminField>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.9rem", marginTop: "0.6rem" }}>
              {paymentGatewayKeys.map((gateway) => (
                <label className="admin-check" key={gateway}>
                  <input
                    type="checkbox"
                    name="storeGateways"
                    value={gateway}
                    defaultChecked={(site.store?.gateways ?? ["stripe", "paypal"]).includes(gateway)}
                  />
                  {paymentGatewayLabels[gateway]}
                </label>
              ))}
            </div>
          </div>
        )}
        <p className="admin-hint">
          Lowering a plan never deletes existing pages or domains, but it blocks adding new content beyond the limit.
          {plan === "starter" && site.pages.length > plans.starter.maxPages ? ` This site currently has ${site.pages.length} pages; remove pages or keep a higher plan.` : ""}
          {plan === "starter" && site.domains.length > 0 ? " Existing domains stay mapped, but new domains cannot be added." : ""}
        </p>
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Required CTA band</h2>
          <p>Every page gets a call to action. Pages that already contain their own CTA section keep that design; all other pages receive this band above the forms.</p>
        </div>
        <label className="admin-check">
          <input type="checkbox" name="ctaEnabled" defaultChecked={cta.enabled} /> Show the site-wide CTA band
        </label>
        <div className="admin-form__grid">
          <AdminField label="Eyebrow">
            <input className="admin-input" name="ctaEyebrow" maxLength={120} defaultValue={cta.eyebrow} placeholder="Neighbourhood · City" />
          </AdminField>
          <AdminField label="Heading">
            <input className="admin-input" name="ctaTitle" maxLength={120} defaultValue={cta.title} placeholder="Visit the business" />
          </AdminField>
          <AdminField label="Body copy" wide>
            <textarea className="admin-input admin-textarea" name="ctaBody" rows={2} maxLength={500} defaultValue={cta.body} placeholder="One useful sentence about booking, ordering or visiting." />
          </AdminField>
          <AdminField label="Primary button label">
            <input className="admin-input" name="ctaPrimaryLabel" maxLength={80} defaultValue={cta.primaryLabel} />
          </AdminField>
          <AdminField label="Primary link" hint="Use @contact, @directions, @catalog, /path or a full URL.">
            <input className="admin-input" name="ctaPrimaryHref" maxLength={2048} defaultValue={cta.primaryHref} />
          </AdminField>
          <AdminField label="Secondary button label">
            <input className="admin-input" name="ctaSecondaryLabel" maxLength={80} defaultValue={cta.secondaryLabel} />
          </AdminField>
          <AdminField label="Secondary link" hint="Leave the label or link empty to hide this button.">
            <input className="admin-input" name="ctaSecondaryHref" maxLength={2048} defaultValue={cta.secondaryHref} />
          </AdminField>
        </div>
        <label className="admin-check">
          <input type="checkbox" name="ctaShowSocial" defaultChecked={cta.showSocial} /> Show social icons in the CTA band
        </label>
        <p className="admin-hint">Social profiles are added under <strong>Business → Social profiles &amp; review links</strong>. They also appear in the footer.</p>
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Site metadata</h2>
          <p>These values are the fallback when a page has no more specific SEO copy.</p>
        </div>
        <div className="admin-form__grid">
          <AdminField label="Google Search Console verification" hint="HTML tag content value only.">
            <input className="admin-input" name="googleVerification" maxLength={256} defaultValue={site.seo.googleVerification} />
          </AdminField>
          <AdminField label="Bing Webmaster verification" hint="HTML tag content value only.">
            <input className="admin-input" name="bingVerification" maxLength={256} defaultValue={site.seo.bingVerification} />
          </AdminField>
          <AdminField label="Default SEO title">
            <input className="admin-input" name="seoTitle" defaultValue={site.seo.title} maxLength={80} />
          </AdminField>
          <AdminField label="Default meta description">
            <input
              className="admin-input"
              name="seoDescription"
              defaultValue={site.seo.description}
              maxLength={180}
            />
          </AdminField>
        </div>
        <ImageSelect
          label="Default social share image"
          value={ogImage}
          onChange={setOgImage}
          media={media}
        />
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Branding</h2>
        </div>
        <ImageSelect label="Header logo" media={media} value={logo} onChange={setLogo} />
        <AdminField label="Footer text" hint="Leave empty for automatic copyright." wide>
          <input className="admin-input" name="footerText" defaultValue={site.footerText} maxLength={240} />
        </AdminField>
        <label key={site.updatedAt}><input type="checkbox" name="hideCredit" defaultChecked={site.hideCredit} /> Hide platform credit</label>
        <details>
          <summary>Custom labels and messages</summary>
          <p className="admin-hint">Leave blank to use the default wording shown.</p>
          <div className="admin-form__grid">
            {Object.entries(defaultLabels).map(([key, text]) => (
              <AdminField key={key} label={key.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase())}>
                <input className="admin-input" name={`label-${key}`} maxLength={240}
                  defaultValue={site.labels?.[key as keyof typeof defaultLabels]} placeholder={text} />
              </AdminField>
            ))}
          </div>
        </details>
      </section>
      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Internal notes</h2>
        </div>
        <AdminField label="Notes" wide>
          <textarea className="admin-input admin-textarea" name="notes" rows={4} defaultValue={site.notes} />
        </AdminField>
      </section>

      <div className="admin-form__footer">
        <FormStatus state={state} />
        <SubmitButton>{status === "published" && site.status !== "published" ? "Publish site" : "Save site settings"}</SubmitButton>
      </div>
    </form>
  );
}
