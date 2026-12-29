import Link from "next/link";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { addWordPressCollection, deleteThemeAction, duplicateThemeAction } from "@/app/admin/actions";
import { readSites, readThemes } from "@/lib/sites/store";
import { fontStack } from "@/lib/sites/theme";
import type { Theme } from "@/lib/sites/types";
import { industries, industryKeys } from "@/lib/sites/industry";
import { themeTierKeys, themeTierMeta, themeTierOf } from "@/lib/sites/plans";
import { sampleFor } from "@/lib/sites/theme-sample";
import Image from "next/image";

export const dynamic = "force-dynamic";

export const metadata = { title: "Themes" };

function ThemeCard({ theme, usage }: { theme: Theme; usage: number }) {
  const t = theme.tokens;
  const sample = sampleFor(theme);
  const preview = `/admin/preview/${theme.id}`;
  const full = t.heroStyle === "full";
  const split = t.heroStyle === "split";
  return (
    <article className="admin-theme-card"><small>{theme.technology === "wordpress-acf" ? "WordPress + ACF" : "React + CMS"} · {theme.active === false ? "Inactive" : "Active"}</small>
      <Link
        href={preview}
        prefetch={false}
        aria-label={`Preview ${theme.name}`}
        className="admin-theme-card__preview"
        data-style={t.heroStyle}
        style={{
          background: split || full ? t.darkBackground : t.background,
          color: full ? "#ffffff" : split ? t.darkInk : t.ink,
        }}
      >
        {(split || full) && <Image src={t.heroImage || sample.cover.src} alt="" fill sizes="360px" />}
        <span>{industries[sample.kind].name}</span>
        <strong
          style={{
            fontFamily: fontStack(t.displayFont),
            fontWeight: t.headingWeight,
            letterSpacing: t.letterSpacing,
          }}
        >
          {sample.name}
        </strong>
        <small style={{ background: t.accent, color: t.accentContrast, borderRadius: t.buttonStyle === "pill" ? 50 : t.radius }}>
          {industries[sample.kind].catalog} ↗
        </small>
      </Link>
      <div className="admin-theme-card__body">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
          <h2>{theme.name}</h2>
          <span className={`admin-pill admin-pill--${themeTierOf(theme) === "3.0" ? "published" : themeTierOf(theme) === "2.0" ? "draft" : "archived"}`}>
            {themeTierMeta[themeTierOf(theme)].label}
          </span>
        </div>
        <p>{t.layout} · {t.heroStyle} · {t.effects?.motion ?? "none"}</p>
        <p>{theme.description}</p>
        <div className="admin-theme-card__swatches" aria-hidden="true">
          {[t.background, t.surface, t.ink, t.accent, t.darkBackground].map((colour, index) => (
            <span key={index} style={{ background: colour }} />
          ))}
        </div>
        <p className="admin-theme-card__tag">
          {usage} {usage === 1 ? "site" : "sites"} using this theme
        </p>
      </div>
      <div className="admin-theme-card__foot">
        <Link href={preview} prefetch={false} className="admin-button admin-button--small">Preview</Link>
        <Link href={`/admin/sites/new?theme=${theme.id}`} className="admin-button admin-button--primary admin-button--small">Use design</Link>
        <Link href={`/admin/themes/${theme.id}`} className="admin-button admin-button--small">
          Edit theme
        </Link>
        <div className="admin-row-actions">
          <form action={duplicateThemeAction}>
            <input type="hidden" name="themeId" value={theme.id} />
            <button type="submit" className="admin-button admin-button--small">
              Duplicate
            </button>
          </form>
          {!theme.builtIn && (
            <form action={deleteThemeAction}>
              <input type="hidden" name="themeId" value={theme.id} />
              <ConfirmSubmit
                message={
                  usage > 0
                    ? `${theme.name} is used by ${usage} site(s). Reassign them first or this will fail. Delete anyway?`
                    : `Delete ${theme.name}? This cannot be undone.`
                }
                className="admin-button admin-button--small admin-button--danger"
              >
                Delete
              </ConfirmSubmit>
            </form>
          )}
        </div>
      </div>
    </article>
  );
}

export default async function AdminThemesPage({
  searchParams,
}: {
  searchParams: Promise<{ industry?: string; tier?: string; technology?: string; availability?: string }>;
}) {
  const { industry, tier, technology, availability } = await searchParams;
  const [themes, sites] = await Promise.all([readThemes(), readSites()]);
  const usage = new Map<string, number>();
  for (const site of sites) {
    usage.set(site.themeId, (usage.get(site.themeId) ?? 0) + 1);
  }
  const activeTier = themeTierKeys.includes(tier as (typeof themeTierKeys)[number]) ? tier : undefined;
  const filtered = themes
    .filter(t => (!technology || (t.technology ?? "nextjs") === technology) && (!availability || (t.active === false ? "inactive" : "active") === availability))
    .filter((t) => !activeTier || themeTierOf(t) === activeTier)
    .filter((t) => !industry || t.industry === industry)
    .sort((a, b) => Number(!!b.industry) - Number(!!a.industry));

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Design system</p>
          <h1 className="admin-title">Themes</h1>
          <p className="admin-subtitle">
            Browse themes by package: 1.0 Basic (4 pages), 2.0 Showcase (8–10 pages), and 3.0 Online Store (with payment gateways).
          </p>
        </div>
        <div className="admin-actions">
          <form action={addWordPressCollection}><button className="admin-button">Add missing WordPress designs</button></form>
          <Link href="/admin/themes/new" className="admin-button admin-button--primary">
            New theme
          </Link>
        </div>
      </header>

      <nav className="admin-tabs" aria-label="Filter themes by package tier">
        <Link className={`admin-tab${!activeTier ? " is-active" : ""}`} href={industry ? `/admin/themes?industry=${industry}` : "/admin/themes"}>
          All packages ({themes.length})
        </Link>
        {themeTierKeys.map((key) => {
          const count = themes.filter((t) => themeTierOf(t) === key).length;
          const href = industry ? `/admin/themes?tier=${key}&industry=${industry}` : `/admin/themes?tier=${key}`;
          return (
            <Link key={key} className={`admin-tab${activeTier === key ? " is-active" : ""}`} href={href}>
              {themeTierMeta[key].label} ({count})
            </Link>
          );
        })}
      </nav>
      <nav className="admin-tabs" aria-label="Filter themes by industry">
        <Link className={`admin-tab${!industry ? " is-active" : ""}`} href={activeTier ? `/admin/themes?tier=${activeTier}` : "/admin/themes"}>
          All industries
        </Link>
        {industryKeys.map((key) => {
          const href = activeTier ? `/admin/themes?tier=${activeTier}&industry=${key}` : `/admin/themes?industry=${key}`;
          return (
            <Link key={key} className={`admin-tab${industry === key ? " is-active" : ""}`} href={href}>
              {industries[key].name}
            </Link>
          );
        })}
      </nav>
      <form className="admin-actions">
        <input type="hidden" name="tier" value={activeTier ?? ""}/><input type="hidden" name="industry" value={industry ?? ""}/>
        <select aria-label="Technology" name="technology" defaultValue={technology}><option value="">All technologies</option><option value="nextjs">React + CMS</option><option value="wordpress-acf">WordPress + ACF</option></select>
        <select aria-label="Availability" name="availability" defaultValue={availability}><option value="">All statuses</option><option>active</option><option>inactive</option></select>
        <button className="admin-button">Apply filters</button>
      </form>
      {!filtered.length && <p>No designs match these filters.</p>}
      <div className="admin-theme-grid">
        {filtered.map((theme) => (
          <ThemeCard key={theme.id} theme={theme} usage={usage.get(theme.id) ?? 0} />
        ))}
      </div>
    </div>
  );
}
