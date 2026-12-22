import type { CSSProperties } from "react";
import { componentStyle } from "./design";
import { effectStyle } from "./effects";
import type { FontChoice, Theme } from "@/lib/sites/types";

const FONT_STACKS: Record<FontChoice, string> = {
  fraunces: "var(--font-display), Georgia, \"Times New Roman\", serif",
  manrope: "var(--font-sans), ui-sans-serif, system-ui, sans-serif",
  georgia: "Georgia, \"Times New Roman\", serif",
  system: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  archivo: "Archivo, \"Archivo Black\", sans-serif",
  "old-standard": "\"Old Standard TT\", Georgia, \"Times New Roman\", serif",
};

export function fontStack(choice: FontChoice): string {
  return FONT_STACKS[choice];
}

export function themeStyle(theme: Theme): CSSProperties {
  const t = theme.tokens;
  return {
    ...effectStyle(t.effects ?? {}),
    ...componentStyle(t),
    "--theme-bg": t.background,
    "--theme-ink": t.ink,
    "--theme-dark": t.darkBackground,
    "--theme-dark-ink": t.darkInk,
    "--button-base": t.accent,
    "--button-ink": t.accentContrast,
    "--site-bg": t.background,
    "--site-surface": t.surface,
    "--site-ink": t.ink,
    "--site-muted": t.muted,
    "--site-accent": t.accent,
    "--site-accent-contrast": t.accentContrast,
    "--site-dark": t.darkBackground,
    "--site-dark-ink": t.darkInk,
    "--site-border": t.border,
    "--site-radius": t.radius,
    "--site-display": fontStack(t.displayFont),
    "--site-body": fontStack(t.bodyFont),
    "--site-heading-weight": String(t.headingWeight),
    "--site-tracking": t.letterSpacing,
  } as CSSProperties;
}

export const LAYOUT_LABELS: Record<Theme["tokens"]["layout"], string> = {
  editorial: "Editorial",
  minimal: "Minimal",
  classic: "Classic",
  bold: "Bold",
};

export const BUTTON_LABELS: Record<Theme["tokens"]["buttonStyle"], string> = {
  solid: "Solid",
  outline: "Outline",
  pill: "Pill",
};

export const HERO_LABELS: Record<Theme["tokens"]["heroStyle"], string> = {
  full: "Full image",
  split: "Split",
  minimal: "Minimal",
};

export const FONT_LABELS: Record<FontChoice, string> = {
  fraunces: "Fraunces (editorial serif)",
  manrope: "Manrope (modern sans)",
  georgia: "Georgia (system serif)",
  system: "System sans",
  mono: "Monospace",
  archivo: "Archivo (modern display)",
  "old-standard": "Old Standard TT (transitional serif)",
};
