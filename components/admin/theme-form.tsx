"use client";
import { DesignControls } from "./design-controls";

import { useMemo, useState } from "react";
import { useActionState } from "react";
import { saveThemeAction, type ActionState } from "@/app/admin/actions";
import { AdminField, FormStatus, ImageSelect, SubmitButton } from "@/components/admin/fields";
import { EffectControls } from "./effect-controls";
import { effectStyle } from "@/lib/sites/effects";
import { industries, industryKeys, type Industry } from "@/lib/sites/industry";
import "@/components/site/motion.css";
import type { MediaItem } from "@/lib/sites/store";
import {
  BUTTON_LABELS,
  FONT_LABELS,
  HERO_LABELS,
  LAYOUT_LABELS,
  fontStack,
} from "@/lib/sites/theme";
import type { CSSProperties } from "react";
import type { Theme, ThemeTokens } from "@/lib/sites/types";

const initial: ActionState = { ok: false };

const COLORS: { key: keyof ThemeTokens; label: string; hint: string }[] = [
  { key: "background", label: "Page background", hint: "Base page colour" },
  { key: "surface", label: "Surface", hint: "Menu, cards, mirror panels" },
  { key: "ink", label: "Body ink", hint: "Primary type colour" },
  { key: "muted", label: "Muted text", hint: "Secondary copy" },
  { key: "accent", label: "Accent", hint: "Buttons, links, markers" },
  { key: "accentContrast", label: "Accent text", hint: "Text on accent" },
  { key: "darkBackground", label: "Dark section", hint: "Footer and CTA" },
  { key: "darkInk", label: "Dark section text", hint: "Footer and CTA type" },
  { key: "border", label: "Hairline", hint: "Borders and rules" },
];

export function ThemeForm({ theme, media }: { theme: Theme; media: MediaItem[] }) {
  const [state, action] = useActionState(saveThemeAction, initial);
  const [name, setName] = useState(theme.name);
  const [industry, setIndustry] = useState(theme.industry);
  const [description, setDescription] = useState(theme.description);
  const [tokens, setTokens] = useState<ThemeTokens>(() => structuredClone(theme.tokens));
  const [replay, setReplay] = useState(0);

  function updateToken<K extends keyof ThemeTokens>(key: K, value: ThemeTokens[K]) {
    setTokens((current) => ({ ...current, [key]: value }));
  }

  const previewStyle = useMemo<CSSProperties>(() => {
    const radius =
      tokens.buttonStyle === "pill" ? "999px" : tokens.radius === "0px" ? "0px" : `calc(${tokens.radius} * 0.3)`;
    return {
      ...effectStyle(tokens.effects ?? {}),
      "--pv-bg": tokens.background,
      "--pv-surface": tokens.surface,
      "--pv-ink": tokens.ink,
      "--pv-muted": tokens.muted,
      "--pv-accent": tokens.accent,
      "--pv-accent-contrast": tokens.accentContrast,
      "--pv-dark": tokens.darkBackground,
      "--pv-dark-ink": tokens.darkInk,
      "--pv-border": tokens.border,
      "--pv-display": fontStack(tokens.displayFont),
      "--pv-body": fontStack(tokens.bodyFont),
      "--pv-weight": String(tokens.headingWeight),
      "--pv-tracking": tokens.letterSpacing,
      "--pv-button-radius": radius,
    } as CSSProperties;
  }, [tokens]);

  const [classification, classify] = useState(theme);
  const payload = JSON.stringify({ ...classification, industry, name, description, tokens });
  const layoutClass =
    tokens.layout === "classic"
      ? "admin-preview__section--classic"
      : tokens.layout === "bold"
        ? "admin-preview__section--bold"
        : "";

  return (
    <form action={action} className="admin-form">
      <input type="hidden" name="themeId" value={theme.id} />
      <input type="hidden" name="theme" value={payload} />

      <div className="admin-theme-editor">
        <div className="admin-form">
          <section className="admin-form__section">
            <div className="admin-form__head">
              <h2>Identity</h2>
              <p>Every site assigned this theme updates as soon as you save.</p>
            </div>
            <div className="admin-form__grid">
              <AdminField label="Version"><input className="admin-input" value={classification.version ?? "1.0"} onChange={e=>classify({...classification,version:e.target.value})}/></AdminField>
              <AdminField label="Technology"><select className="admin-input" value={classification.technology ?? "nextjs"} onChange={e => classify({...classification, technology: e.target.value as Theme["technology"]})}><option value="nextjs">React + CMS</option><option value="wordpress-acf">WordPress + ACF</option></select></AdminField>
              <AdminField label="Package"><select className="admin-input" value={classification.tier ?? "1.0"} onChange={e => classify({...classification, tier: e.target.value as Theme["tier"]})}><option>1.0</option><option>2.0</option><option>3.0</option></select></AdminField>
              <label><input type="checkbox" checked={classification.active !== false} onChange={e => classify({...classification, active:e.target.checked})}/> Available for new sites</label>
              <label><input type="checkbox" checked={classification.exportEnabled !== false} onChange={e => classify({...classification, exportEnabled:e.target.checked})}/> Allow source generation</label>
              <AdminField label="Theme name">
                <input
                  className="admin-input"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={60}
                />
              </AdminField>
              <AdminField label="Recommended industry">
                <select className="admin-input" value={industry ?? ""} onChange={e => setIndustry((e.target.value || undefined) as Industry | undefined)}>
                  <option value="">All industries</option>
                  {industryKeys.map(key => <option key={key} value={key}>{industries[key].name}</option>)}
                </select>
              </AdminField>
              <AdminField label="Description">
                <input
                  className="admin-input"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={200}
                />
              </AdminField>
            </div>
          </section>

          <section className="admin-form__section">
            <div className="admin-form__head">
              <h2>Palette</h2>
              <p>Use accessible contrast: body text against its background, accent text against accent.</p>
            </div>
            <div className="admin-color-grid">
              {COLORS.map((color) => (
                <label className="admin-color-field" key={color.key}>
                  <span className="admin-label">{color.label}</span>
                  <span className="admin-color-field__controls">
                    <input
                      type="color"
                      className="admin-color-field__swatch"
                      value={String(tokens[color.key])}
                      onChange={(event) => updateToken(color.key, event.target.value as never)}
                      aria-label={`${color.label} colour picker`}
                    />
                    <input
                      className="admin-input"
                      value={String(tokens[color.key])}
                      onChange={(event) => updateToken(color.key, event.target.value as never)}
                      aria-label={`${color.label} hex value`}
                    />
                  </span>
                  <span className="admin-field__hint">{color.hint}</span>
                </label>
              ))}
            </div>
          </section>

          <section className="admin-form__section">
            <div className="admin-form__head">
              <h2>Typography</h2>
              <p>Display type is used for headings and the wordmark. Body type carries paragraphs and UI.</p>
            </div>
            <div className="admin-form__grid">
              <AdminField label="Display typeface">
                <select
                  className="admin-input"
                  value={tokens.displayFont}
                  onChange={(event) => updateToken("displayFont", event.target.value as ThemeTokens["displayFont"])}
                >
                  {Object.entries(FONT_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </AdminField>
              <AdminField label="Body typeface">
                <select
                  className="admin-input"
                  value={tokens.bodyFont}
                  onChange={(event) => updateToken("bodyFont", event.target.value as ThemeTokens["bodyFont"])}
                >
                  {Object.entries(FONT_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </AdminField>
              <AdminField label="Heading weight" hint={`${tokens.headingWeight}`}>
                <input
                  type="range"
                  min={300}
                  max={800}
                  step={100}
                  value={tokens.headingWeight}
                  onChange={(event) => updateToken("headingWeight", Number(event.target.value))}
                />
              </AdminField>
              <AdminField label="Heading tracking" hint="CSS letter-spacing, e.g. -0.02em">
                <input
                  className="admin-input"
                  value={tokens.letterSpacing}
                  onChange={(event) => updateToken("letterSpacing", event.target.value)}
                />
              </AdminField>
              <AdminField label="Corner radius" hint="CSS length, e.g. 0px, 8px or 1.25rem">
                <input
                  className="admin-input"
                  value={tokens.radius}
                  onChange={(event) => updateToken("radius", event.target.value)}
                />
              </AdminField>
            </div>
          </section>

          <section className="admin-form__section">
            <div className="admin-form__head">
              <h2>Layout &amp; components</h2>
            </div>
            <div className="admin-form__grid">
              <AdminField label="Layout character">
                <select
                  className="admin-input"
                  value={tokens.layout}
                  onChange={(event) => updateToken("layout", event.target.value as ThemeTokens["layout"])}
                >
                  {Object.entries(LAYOUT_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </AdminField>
              <AdminField label="Hero treatment">
                <select
                  className="admin-input"
                  value={tokens.heroStyle}
                  onChange={(event) => updateToken("heroStyle", event.target.value as ThemeTokens["heroStyle"])}
                >
                  {Object.entries(HERO_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </AdminField>
              <AdminField label="Button style">
                <select
                  className="admin-input"
                  value={tokens.buttonStyle}
                  onChange={(event) => updateToken("buttonStyle", event.target.value as ThemeTokens["buttonStyle"])}
                >
                  {Object.entries(BUTTON_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </AdminField>
            </div>
          </section>
          <DesignControls tokens={tokens} change={components => updateToken("components", components)} />
          <section className="admin-form__section">
            <h2>Default hero image</h2>
            <ImageSelect label="Cover photo" value={tokens.heroImage ?? ""} media={media}
              hint="Used when the page has no cover photo. Minimal heroes hide photography."
              onChange={src => updateToken("heroImage", src)} />
            <AdminField label="Cover alt text">
              <input className="admin-input" value={tokens.heroAlt ?? ""} onChange={e => updateToken("heroAlt", e.target.value)} />
            </AdminField>
          </section>
          <section className="admin-form__section">
            <h2>Animation, images &amp; sizing</h2>
            <p className="admin-hint">Set defaults for every page. Individual sections can override these values.</p>
            <EffectControls value={tokens.effects} onChange={effects => updateToken("effects", effects)} />
            <button type="button" className="admin-button" onClick={() => setReplay(n => n + 1)}>Replay animation</button>
            <a className="admin-button" href={`/admin/preview/${theme.id}`} target="_blank" rel="noopener noreferrer">Preview saved design ↗</a>
          </section>
        </div>

        <div className="admin-preview" style={previewStyle} aria-label="Live theme preview" data-hero={tokens.heroStyle}>
          <div className="admin-preview__top">
            <span className="admin-preview__brand">{name || "Venue name"}</span>
            <span className="admin-preview__nav">
              <span>{industry ? industries[industry].catalog : "Menu"}</span>
              <span>About</span>
              <span>Visit</span>
            </span>
          </div>
          <div className="admin-preview__hero" key={`${replay}-${JSON.stringify(tokens.effects)}`} data-motion={tokens.effects?.motion}>
            {tokens.heroStyle !== "minimal" && <img alt="" src={tokens.heroImage || "/images/placeholder-venue.webp"} />}
            <span className="admin-preview__kicker">{industry ? industries[industry].name : "Local business"}</span>
            <p className="admin-preview__title">
              {name}
              <em>{industry ? industries[industry].heading : "In your neighborhood"}</em>
            </p>
            <div className="admin-preview__buttons">
              <span className="admin-preview__button">{industry ? industries[industry].action : "Contact us"}</span>
              <span className="admin-preview__button admin-preview__button--outline">Directions</span>
            </div>
          </div>
          <div className={`admin-preview__section ${layoutClass}`}>
            <h3>About the business</h3>
            <p>
              Every heading, paragraph, button and hairline in the live site inherits this
              theme. Change a token here and it applies to every assigned client site.
            </p>
          </div>
          <div className="admin-preview__section">
            <h3>{industry ? industries[industry].catalog : "Offerings"}</h3>
            <p>{industry ? industries[industry].heading : "Explore the highlights."}</p>
          </div>
          <div className="admin-preview__foot">
            {name || "Venue"} · Made with SPINUP
          </div>
        </div>
      </div>

        <div className="admin-form__footer">
          <FormStatus state={state} />
          <SubmitButton>Save theme</SubmitButton>
        </div>
    </form>
  );
}
