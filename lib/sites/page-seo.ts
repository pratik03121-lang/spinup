import type { Site, SitePage, ThemeTokens } from "./types";

export type SeoContext = {
  site: Site;
  tokens: ThemeTokens;
  base: string;
  ai: boolean;
};

export function socialPhoto(site: Site, page: SitePage) {
  const src = page.seo?.image || site.seo.ogImage || site.business.primaryImage;
  const alt = page.seo?.imageAlt ?? (src === site.business.primaryImage
    ? site.business.primaryImageAlt : site.business.images.find(image => image.src === src)?.alt ?? "");
  return { src, alt };
}

export function pagePhotos(site: Site, page: SitePage, tokens: ThemeTokens) {
  const photos: { key: string; src: string; alt: string; caption: string; label: string }[] = [];
  const b = site.business;
  for (const s of page.sections) {
    if (s.type === "gallery") {
      const custom = !!s.items?.length;
      for (const image of custom ? s.items! : b.images) {
        const key = `${s.id}:${image.id}`;
        photos.push({ ...image, key, label: "Gallery", alt: custom ? image.alt : page.seo?.galleryAlts?.[key] ?? image.alt });
      }
      continue;
    }
    if (!["hero", "text", "cta"].includes(s.type)) continue;
    if (s.type === "hero" && (s.heroStyle ?? tokens.heroStyle) === "minimal") continue;
    const cover = s.type === "hero" && tokens.heroImage;
    const src = s.image || cover || (s.type === "text" ? "" : b.primaryImage);
    if (!src) continue;
    const alt = s.imageAlt ?? (s.type === "hero" && !s.image
      ? cover ? tokens.heroAlt ?? "" : b.primaryImageAlt : "");
    photos.push({ key: s.id, src, alt, label: s.type, caption: b.images.find(i => i.src === src)?.caption ?? "" });
  }
  return [...photos, { ...socialPhoto(site, page), key: "$social", label: "Social share", caption: "" }];
}

export function changeAlt(page: SitePage, key: string, alt: string): SitePage {
  if (key === "$social") return { ...page, seo: { ...page.seo, imageAlt: alt } };
  const section = page.sections.find(s => key === s.id || key.startsWith(`${s.id}:`));
  if (!section) return page;
  if (section.type === "gallery" && !section.items?.length) {
    return { ...page, seo: { ...page.seo, galleryAlts: { ...page.seo?.galleryAlts, [key]: alt } } };
  }
  return { ...page, sections: page.sections.map(s => {
    if (s !== section) return s;
    if (s.type !== "gallery") return { ...s, imageAlt: alt };
    return { ...s, items: s.items?.map(i => `${s.id}:${i.id}` === key ? { ...i, alt } : i) };
  }) };
}

export function audit(page: SitePage, pages: SitePage[], photos: ReturnType<typeof pagePhotos>) {
  const issues: string[] = [];
  const title = page.seoTitle.trim();
  const description = page.seoDescription.trim();
  if (title.length < 30 || title.length > 60) issues.push("Aim for a concise title (roughly 30–60 characters).");
  if (description.length < 100 || description.length > 160) issues.push("Review the description length (roughly 100–160 characters).");
  const others = pages.filter(p => p.id !== page.id);
  if (others.some(p => p.seoTitle.trim().toLowerCase() === title.toLowerCase())) issues.push("Another page uses this title.");
  if (others.some(p => p.seoDescription.trim().toLowerCase() === description.toLowerCase())) issues.push("Another page uses this description.");
  const heroes = page.sections.filter(s => s.type === "hero");
  if (heroes.length !== 1 || !heroes[0]?.title?.trim()) issues.push("Use one hero with a descriptive H1 heading.");
  const focus = page.seo?.focus?.trim().toLowerCase();
  if (page.seo?.showAnswer && !page.seo.answer?.trim()) issues.push("Add a verified answer or disable its display.");
  if (page.seo?.showAnswer && !page.seo.sourceUrl) issues.push("Consider linking to an authoritative source for the answer.");
  if (page.seo?.canonical && others.some(p => p.seo?.canonical === page.seo?.canonical)) issues.push("Another page shares this canonical URL. Check the intended primary page.");
  if (focus && !title.toLowerCase().includes(focus)) issues.push("Consider using the focus phrase naturally in the title.");
  const missing = photos.filter(p => !p.alt.trim()).length;
  if (missing) issues.push(`Review ${missing} blank alt field(s). Leave decorative photos blank.`);
  return issues;
}
