import type { Site, Theme } from "./types";
import { compatible, planFor, siteTechnology } from "./plans";

/**
 * Publish preflight: evidence-based readiness report computed from the site
 * record. Pure and read-only — safe to run for drafts and already-published
 * sites. Blockers gate the draft -> published transition server-side;
 * warnings never block content saves.
 */
export type PreflightSeverity = "blocker" | "warning";
export type PreflightGroup = "Business" | "Pages" | "Media" | "SEO" | "Domain" | "Legal" | "Site";

export type PreflightIssue = {
  severity: PreflightSeverity;
  group: PreflightGroup;
  code: string;
  message: string;
  field?: string;
  tab: "settings" | "business" | "pages" | "seo" | "forms" | "deployment" | "theme";
};

export type PreflightReport = {
  ok: boolean;
  blockers: PreflightIssue[];
  warnings: PreflightIssue[];
  checks: PreflightIssue[];
};

export const PREFLIGHT_GROUPS: PreflightGroup[] = ["Business", "Pages", "Media", "SEO", "Domain", "Legal", "Site"];

const PLACEHOLDER_IMAGE = /placeholder-venue\.webp$/;
const SAMPLE_PHONE = "+1 305 555 0100";

export function preflightSite(site: Site, theme?: Theme): PreflightReport {
  const issues: PreflightIssue[] = [];
  const add = (severity: PreflightSeverity, group: PreflightGroup, code: string, message: string, tab: PreflightIssue["tab"], field?: string) => {
    issues.push({ severity, group, code, message, tab, field });
  };
  const b = site.business;
  const plan = planFor(site);

  // Business ---------------------------------------------------------------
  if (!b.name.trim()) add("blocker", "Business", "business-name-missing", "Business name is missing.", "business", "business.name");
  if (b.verified === false) add("blocker", "Business", "business-unverified", "Verify the business details under Business before publishing.", "business", "business.verified");
  else if (b.verified !== true) add("warning", "Business", "business-not-confirmed", "Business details are not marked verified. Confirm name, address and contact information.", "business", "business.verified");
  if (b.contact.email.trim().endsWith(".example") || b.contact.websiteUrl.trim().endsWith(".example") || b.contact.reservationUrl.trim().endsWith(".example"))
    add("blocker", "Business", "placeholder-contact", "Replace sample (.example) email, website or reservation links with verified client details.", "business", "business.contact");
  if (b.contact.phone.trim() === SAMPLE_PHONE) add("blocker", "Business", "placeholder-phone", "Replace the sample phone number with the venue's real number.", "business", "business.contact.phone");
  if (b.address.street.trim() === "Add street address") add("blocker", "Business", "placeholder-address", "Replace the sample street address.", "business", "business.address.street");
  if (b.address.postalCode.trim() === "00000") add("blocker", "Business", "placeholder-postal", "Replace the sample postal code (00000).", "business", "business.address.postalCode");
  for (const [label, value, field] of [
    ["street address", b.address.street, "business.address.street"],
    ["city", b.address.city, "business.address.city"],
    ["postal code", b.address.postalCode, "business.address.postalCode"],
    ["phone", b.contact.phone, "business.contact.phone"],
    ["email", b.contact.email, "business.contact.email"],
  ] as const) {
    if (!value.trim()) add("blocker", "Business", "business-essential-missing", `Business ${label} is missing.`, "business", field);
  }
  const geo = b.geo as { latitude?: number; longitude?: number } | undefined;
  if (!geo || !Number.isFinite(geo.latitude) || !Number.isFinite(geo.longitude) || Math.abs(geo.latitude!) > 90 || Math.abs(geo.longitude!) > 180)
    add("blocker", "Business", "geo-invalid", "Map coordinates are missing or invalid. Set the venue location under Business.", "business", "business.geo");
  else if (geo.latitude === 0 && geo.longitude === 0)
    add("warning", "Business", "geo-unset", "Coordinates are 0,0, which looks unset. Confirm the mapped location.", "business", "business.geo");
  if (!b.faqs.length) add("warning", "Business", "no-faqs", "No FAQs yet. Publishing without FAQs loses FAQ rich-result eligibility.", "business", "business.faqs");
  if (!b.socials.length) add("warning", "Business", "no-socials", "No social profiles linked.", "business", "business.socials");
  if (!b.reviews.length && !(b.testimonials?.length)) add("warning", "Business", "no-reviews", "No review platform links or testimonials. Link the profiles visitors will check.", "business", "business.reviews");

  // Pages ------------------------------------------------------------------
  if (!site.pages.length) add("blocker", "Pages", "no-pages", "The site has no pages. Add a home page before publishing.", "pages");
  if (!site.pages.some((p) => p.slug === "home")) add("blocker", "Pages", "no-home-page", "A site needs a page with the slug \"home\".", "pages");
  const slugs = new Set<string>();
  const titles = new Map<string, string>();
  const descriptions = new Map<string, string>();
  for (const page of site.pages) {
    if (slugs.has(page.slug)) add("blocker", "Pages", "duplicate-slug", `Duplicate page slug "${page.slug}".`, "pages", `pages.${page.slug}`);
    slugs.add(page.slug);
    if (!page.seoTitle.trim() || !page.seoDescription.trim())
      add("blocker", "Pages", "page-seo-missing", `"${page.title}" is missing an SEO title or description.`, "pages", `pages.${page.slug}.seo`);
    if (!page.sections.some((s) => !s.hidden))
      add("blocker", "Pages", "page-empty", `"${page.title}" has no visible sections.`, "pages", `pages.${page.slug}.sections`);
    if (page.slug === "home" && page.seo?.noIndex)
      add("blocker", "Pages", "home-noindex", "The home page is set to noindex, so the published site would be invisible to search engines.", "seo", `pages.${page.slug}.seo.noIndex`);
    const heroes = page.sections.filter((s) => s.type === "hero" && !s.hidden);
    if (heroes.length !== 1 || !heroes[0]?.title?.trim())
      add("warning", "Pages", "hero-guidance", `"${page.title}": use exactly one hero with a descriptive heading (one H1 per page).`, "pages", `pages.${page.slug}.hero`);
    // SEO lengths mirror lib/sites/page-seo.ts audit ranges (advice, not schema).
    if (page.seoTitle.trim() && (page.seoTitle.trim().length < 30 || page.seoTitle.trim().length > 60))
      add("warning", "SEO", "page-title-length", `"${page.title}" SEO title is ${page.seoTitle.trim().length} characters (aim for roughly 30–60).`, "seo", `pages.${page.slug}.seoTitle`);
    if (page.seoDescription.trim() && (page.seoDescription.trim().length < 100 || page.seoDescription.trim().length > 160))
      add("warning", "SEO", "page-description-length", `"${page.title}" meta description is ${page.seoDescription.trim().length} characters (aim for roughly 100–160).`, "seo", `pages.${page.slug}.seoDescription`);
    const titleKey = page.seoTitle.trim().toLowerCase();
    if (titleKey && titles.has(titleKey)) add("warning", "SEO", "duplicate-title", `"${page.title}" shares its SEO title with "${titles.get(titleKey)}".`, "seo", `pages.${page.slug}.seoTitle`);
    if (titleKey) titles.set(titleKey, page.title);
    const descKey = page.seoDescription.trim().toLowerCase();
    if (descKey && descriptions.has(descKey)) add("warning", "SEO", "duplicate-description", `"${page.title}" shares its meta description with "${descriptions.get(descKey)}".`, "seo", `pages.${page.slug}.seoDescription`);
    if (descKey) descriptions.set(descKey, page.title);
  }

  // Media ------------------------------------------------------------------
  if (PLACEHOLDER_IMAGE.test(b.primaryImage)) add("blocker", "Media", "placeholder-primary-image", "Replace the placeholder primary photo with real venue photography.", "business", "business.primaryImage");
  if (PLACEHOLDER_IMAGE.test(site.seo.ogImage)) add("blocker", "Media", "placeholder-og-image", "Replace the placeholder social share image.", "settings", "seo.ogImage");
  if (!b.primaryImageAlt.trim() || b.primaryImageAlt.trim().length < 10)
    add("warning", "Media", "primary-alt-thin", "Primary photo alt text is missing or very short. Describe the photo for screen readers and search.", "business", "business.primaryImageAlt");
  if (!site.seo.ogImage.trim()) add("warning", "Media", "og-image-missing", "No social share (OG) image set. The primary photo will be used as a fallback.", "settings", "seo.ogImage");
  const blankAlts = [
    ...b.images.filter((i) => !i.alt?.trim()),
    ...site.pages.flatMap((p) => p.sections.flatMap((s) => [
      ...(s.image && !s.imageAlt?.trim() ? [s.image] : []),
      ...(s.items ?? []).filter((i) => !i.alt?.trim()).map((i) => i.src),
    ])),
  ].length;
  if (blankAlts) add("warning", "Media", "blank-alt-text", `${blankAlts} image(s) have no alt text. Add descriptions, or mark decorative images explicitly in the editor.`, "business", "business.images");

  // SEO (site level) ---------------------------------------------------------
  if (!site.seo.title.trim() || site.seo.title.trim().length < 10 || site.seo.title.trim().length > 80)
    add("blocker", "SEO", "site-title-length", "Site SEO title is missing or outside 10–80 characters.", "settings", "seo.title");
  if (!site.seo.description.trim() || site.seo.description.trim().length < 40 || site.seo.description.trim().length > 180)
    add("blocker", "SEO", "site-description-length", "Site meta description is missing or outside 40–180 characters.", "settings", "seo.description");
  if (!site.seo.googleVerification?.trim())
    add("warning", "SEO", "no-search-verification", "No Google Search Console verification token set. The site can still be indexed, but ownership can't be claimed in Search Console yet.", "settings", "seo.googleVerification");

  // Domain -------------------------------------------------------------------
  const seenDomains = new Set<string>();
  for (const domain of site.domains) {
    const normalised = domain.trim().toLowerCase().replace(/^www\./, "");
    if (!domain.trim() || /[\s/:]/.test(domain) || !/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(domain.trim().toLowerCase()))
      add("blocker", "Domain", "domain-invalid", `"${domain}" is not a valid hostname. Enter a bare host such as venue.com (no protocol or path).`, "settings", "domains");
    if (seenDomains.has(normalised)) add("blocker", "Domain", "domain-duplicate", `Domain "${domain}" is listed more than once.`, "settings", "domains");
    seenDomains.add(normalised);
    if (normalised.endsWith(".localhost")) add("warning", "Domain", "domain-localhost", `"${domain}" is a localhost domain and will not resolve for public visitors. Map the real domain before launch.`, "settings", "domains");
  }
  if (plan.customDomains && !site.domains.length)
    add("warning", "Domain", "domain-not-mapped", "No custom domain mapped. The site will be reachable at the platform preview URL only.", "settings", "domains");
  if (!plan.customDomains && site.domains.length)
    add("warning", "Domain", "domain-plan", `${plan.name} does not include custom domains. Existing mapping stays, but new domains cannot be added on this plan.`, "settings", "domains");

  // Legal --------------------------------------------------------------------
  if ((site.forms?.contact ?? true) && !site.forms?.privacyUrl?.trim())
    add("warning", "Legal", "privacy-url-missing", "Contact forms are enabled but no privacy policy URL is set. Add one under Forms & inbox.", "forms", "forms.privacyUrl");

  // Site / theme compatibility ----------------------------------------------
  if (theme) {
    if (theme.id !== site.themeId || !compatible(site.plan ?? "custom", theme, siteTechnology(site)))
      add("blocker", "Site", "theme-incompatible", "The selected theme does not match the site's package, tier or technology. Choose a compatible design under Settings.", "settings", "themeId");
    if (theme.exportEnabled === false)
      add("warning", "Site", "theme-export-disabled", "This theme is not enabled for source export. Platform publishing is unaffected.", "theme", "theme.exportEnabled");
  }
  if (siteTechnology(site) !== "wordpress-acf" && site.pages.some((p) => (site.plan !== "starter" && p.slug === "cms") || (site.plan === "pro" && p.slug === "online-shop")))
    add("blocker", "Site", "reserved-slug", "Rename pages that conflict with reserved paths (/cms, /online-shop).", "pages", "pages.slug");

  const blockers = issues.filter((i) => i.severity === "blocker");
  const warnings = issues.filter((i) => i.severity === "warning");
  return { ok: blockers.length === 0, blockers, warnings, checks: issues };
}
