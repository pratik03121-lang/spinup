import type { Site, SiteCta } from "./types";

export type ResolvedCta = {
  enabled: boolean;
  eyebrow: string;
  title: string;
  body: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  showSocial: boolean;
};

/**
 * The required site-wide CTA. Pages that already contain a `cta` section keep
 * their own design; every other page receives this band automatically.
 */
export function resolveCta(site: Site): ResolvedCta {
  const business = site.business;
  const cta: SiteCta = site.cta ?? {};
  const place = [business.address.neighbourhood, business.address.city].filter(Boolean).join(", ");
  return {
    enabled: cta.enabled !== false,
    eyebrow: cta.eyebrow ?? (place ? place : ""),
    title: cta.title?.trim() || `Visit ${business.name}`,
    body: cta.body ?? "",
    primaryLabel: cta.primaryLabel?.trim() || business.contact.reservationLabel,
    primaryHref: cta.primaryHref || "@contact",
    secondaryLabel: cta.secondaryLabel?.trim() || "Get directions",
    secondaryHref: cta.secondaryHref || "@directions",
    showSocial: cta.showSocial !== false,
  };
}
