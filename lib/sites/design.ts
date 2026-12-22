import type { CSSProperties } from "react";
import type { ThemeTokens } from "./types";

export const componentColors = {
  header: ["Header background", "background"], headerText: ["Header text", "ink"],
  footer: ["Footer background", "darkBackground"], footerText: ["Footer text", "darkInk"],
  form: ["Form cards", "surface"], formText: ["Form labels", "ink"],
  input: ["Input background", "background"], inputText: ["Input text", "ink"],
  button: ["Primary button", "accent"], buttonText: ["Button text", "accentContrast"],
} as const;
export const sizes = {
  logoHeight: ["Logo height", 24, 100, 48], navigation: ["Navigation type", 11, 20, 12],
  buttonSize: ["Button type", 11, 22, 13], buttonHeight: ["Button height", 40, 80, 48],
  inputRadius: ["Input rounding", 0, 36, 6], formPadding: ["Form padding", 12, 56, 28],
  galleryGap: ["Gallery gap", 0, 48, 14], gutter: ["Page margin", 12, 90, 36],
} as const;
export const palette = {
  background: "Background", surface: "Card background", ink: "Text", muted: "Secondary text",
  accent: "Accent", accentContrast: "Accent text", darkBackground: "Dark background", darkInk: "Light text", border: "Border",
} as const;
export type Palette = Partial<Record<keyof typeof palette, string>>;
export type Components = Partial<Record<keyof typeof componentColors, string> & Record<keyof typeof sizes, number>> & {
  sticky?: boolean; uppercase?: boolean; stackForms?: boolean; mobileBar?: boolean;
};
export function componentStyle(tokens: ThemeTokens) {
  const settings = tokens.components ?? {};
  const css: Record<string, string> = {};
  for (const key of Object.keys(componentColors) as (keyof typeof componentColors)[]) {
    if (settings[key]) css[`--custom-${key}`] = settings[key];
  }
  for (const key of Object.keys(sizes) as (keyof typeof sizes)[]) {
    if (settings[key] !== undefined) css[`--custom-${key}`] = `${settings[key]}px`;
  }
  if (settings.sticky === false) css["--custom-position"] = "relative";
  if (settings.uppercase === false) css["--custom-case"] = "none";
  if (settings.stackForms) css["--custom-forms"] = "minmax(0,1fr)";
  if (settings.mobileBar === false) {
    css["--custom-mobile"] = "none";
    css["--mobile-padding"] = "0px";
  }
  return css as CSSProperties;
}

export function paletteStyle(colors: Palette): CSSProperties {
  const vars = { background: "bg", surface: "surface", ink: "ink", muted: "muted", accent: "accent",
    accentContrast: "accent-contrast", darkBackground: "dark", darkInk: "dark-ink", border: "border" };
  return {
    ...Object.fromEntries((Object.keys(colors) as (keyof Palette)[]).map(k => [`--site-${vars[k]}`, colors[k]])),
    "--button-base": colors.accent, "--button-ink": colors.accentContrast,
  } as CSSProperties;
}
