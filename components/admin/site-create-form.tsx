"use client";

import { useState } from "react";
import { useActionState } from "react";
import { createSiteAction, type ActionState } from "@/app/admin/actions";
import { AdminField, FormStatus, SubmitButton } from "@/components/admin/fields";
import type { Theme } from "@/lib/sites/types";
import { slugify } from "@/lib/sites/factory";
import { planKeys, plans, themesForPlan, themeTierOf } from "@/lib/sites/plans";
import type { PlanKey } from "@/lib/sites/types";
import { industries, industryKeys, businessKinds, kindKeys, type Industry, type BusinessKind } from "@/lib/sites/industry";

const initial: ActionState = { ok: false };

export function SiteCreateForm({ themes, initialTheme }: { themes: Theme[]; initialTheme?: string }) {
  const preset = themes.find(t => t.id === initialTheme) ?? themes.find(t => t.industry === "restaurant") ?? themes[0];
  const initialPlan: PlanKey =
    preset && themeTierOf(preset) === "3.0"
      ? "pro"
      : preset && themeTierOf(preset) === "2.0"
        ? "growth"
        : "starter";
  const [industry, setIndustry] = useState<Industry>(preset?.industry ?? "restaurant");
  const [kind, setKind] = useState<BusinessKind>(industries[industry].type);
  const [plan, setPlan] = useState<PlanKey>(initialPlan);
  const availableThemes = themesForPlan(themes, plan);
  const [design, setDesign] = useState(preset?.id ?? availableThemes[0]?.id ?? "");
  const profile = industries[industry];
  const [state, action] = useActionState(createSiteAction, initial);
  const [clientName, setClientName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const limits = plans[plan];

  return (
    <form action={action} className="admin-form">
      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Business &amp; industry</h2>
          <p>Home · {profile.catalog} · About · Visit. All designs include location SEO.</p>
        </div>
        <div className="admin-form__grid">
          <AdminField label="Industry" wide>
            <select className="admin-input" value={industry} onChange={e => {
              const key = e.target.value as Industry;
              setIndustry(key);
              setKind(industries[key].type);
              setDesign(themes.find(t => t.industry === key)?.id ?? preset.id);
            }}>
              {industryKeys.map(key => <option key={key} value={key}>{industries[key].name}</option>)}
            </select>
          </AdminField>
          <AdminField label="Client name" hint="Also used as the initial legal name.">
            <input
              className="admin-input"
              name="clientName"
              minLength={2}
              required
              value={clientName}
              onChange={(event) => {
                const value = event.target.value;
                setClientName(value);
                if (!slugEdited) setSlug(slugify(value));
              }}
            />
          </AdminField>
          <AdminField label="Business name">
            <input className="admin-input" name="name" placeholder="Defaults to the client name" />
          </AdminField>
          <AdminField label="Preview slug" hint="Lowercase words separated by hyphens.">
            <input
              className="admin-input"
              name="slug"
              required
              pattern="[a-z0-9\-]+"
              value={slug}
              onChange={(event) => {
                setSlugEdited(true);
                setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-{2,}/g, "-"));
              }}
              onBlur={(event) => setSlug(slugify(event.target.value))}
            />
          </AdminField>
          <AdminField label="Design theme" hint={`Showing ${availableThemes.length} theme${availableThemes.length === 1 ? "" : "s"} for ${limits.name}.`}>
            <select className="admin-input" name="themeId" value={design} onChange={e => setDesign(e.target.value)} required>
              {[true, false].map(match => {
                const group = availableThemes.filter(t => (t.industry === industry) === match);
                if (!group.length) return null;
                return (
                  <optgroup key={String(match)} label={match ? "Recommended" : "Other matching designs"}>
                    {group.map(t => <option key={t.id} value={t.id}>{t.name} ({themeTierOf(t)})</option>)}
                  </optgroup>
                );
              })}
            </select>
          </AdminField>
          <AdminField label="Category">
            <input key={kind} className="admin-input" name="category" defaultValue={businessKinds[kind][1]} />
          </AdminField>
          <AdminField label="Schema.org type">
            <select className="admin-input" name="schemaType" value={kind} onChange={e => setKind(e.target.value as BusinessKind)}>
              {kindKeys.filter(k => businessKinds[k][0] === industry).map(k => <option key={k} value={k}>{k}</option>)}
            </select>
          </AdminField>
        </div>
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Address</h2>
          <p>Used in the footer, contact page, map embed, metadata and structured data.</p>
        </div>
        <div className="admin-form__grid">
          <AdminField label="Street address">
            <input className="admin-input" name="street" />
          </AdminField>
          <AdminField label="Neighbourhood">
            <input className="admin-input" name="neighbourhood" />
          </AdminField>
          <AdminField label="City">
            <input className="admin-input" name="city" />
          </AdminField>
          <AdminField label="Region / state">
            <input className="admin-input" name="region" />
          </AdminField>
          <AdminField label="ZIP / postal code">
            <input className="admin-input" name="postalCode" minLength={2} />
          </AdminField>
          <AdminField label="Country">
            <input className="admin-input" name="country" defaultValue="United States" />
          </AdminField>
          <AdminField label="Local time zone">
            <select className="admin-input" name="timezone">
              {["America/New_York","America/Chicago","America/Denver","America/Phoenix","America/Los_Angeles","America/Anchorage","Pacific/Honolulu","America/Puerto_Rico"].map(zone => <option key={zone}>{zone}</option>)}
            </select>
          </AdminField>
        </div>
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Contact &amp; domain</h2>
          <p>
            All fields can be changed later. A domain can only be mapped to one site.
          </p>
        </div>
        <div className="admin-form__grid">
          <AdminField label="Phone">
            <input className="admin-input" name="phone" minLength={3} placeholder="+1 305 555 0100" />
          </AdminField>
          <AdminField label="Email">
            <input className="admin-input" name="email" type="email" placeholder="hello@venue.com" />
          </AdminField>
          <AdminField
            label="Client package / plan"
            hint={`${limits.maxPages >= 1000 ? "Unlimited" : limits.maxPages} pages · ${limits.onlineStore ? "online store + payments" : limits.showcasePages ? "service/product showcase" : "basic local site"}`}
          >
            <select
              className="admin-input"
              name="plan"
              value={plan}
              onChange={(event) => {
                const nextPlan = event.target.value as PlanKey;
                setPlan(nextPlan);
                const matching = themesForPlan(themes, nextPlan);
                if (!matching.some((t) => t.id === design)) {
                  const preferred = matching.find((t) => t.industry === industry) ?? matching[0];
                  setDesign(preferred?.id ?? "");
                }
              }}
            >
              {planKeys.map(key => <option key={key} value={key}>{plans[key].name}</option>)}
            </select>
          </AdminField>
          <AdminField
            label="Client domain"
            hint={limits.customDomains
              ? "Optional. Example: venue.com. The site stays in draft until published."
              : "Not included in this plan. Leave blank or choose Growth/Pro."}
            wide
          >
            <input
              className="admin-input"
              name="domain"
              placeholder="venue.com"
              disabled={!limits.customDomains}
            />
          </AdminField>
        </div>
        <p className="admin-hint">
          Plan limits are enforced in the admin. Lowering a plan later never deletes content, but blocks new pages,
          domains and features beyond the tier.
        </p>
        <p className="admin-hint">
          <code>robots.txt</code> and <code>sitemap.xml</code> are generated automatically for each site.
          Draft and archived sites stay blocked from crawling; published sites list their indexable pages.
        </p>
      </section>

      <div className="admin-form__footer">
        <FormStatus state={state} />
        <SubmitButton pendingLabel="Creating site…">Create draft site</SubmitButton>
      </div>
    </form>
  );
}
