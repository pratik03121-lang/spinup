import { getStructuredOpeningHours } from "@/lib/hours";
import { industryFor, catalogPage } from "./industry";
import { normaliseHost, pagePath, siteBaseUrl, sitePageUrl } from "@/lib/sites/store";
import type { Site, SitePage } from "@/lib/sites/types";

function absolute(base: string, path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return new URL(path, base).href;
}

export function buildSiteBusinessJsonLd(site: Site) {
  const base = siteBaseUrl(site);
  const business = site.business;
  const profile = industryFor(business.schemaType);
  const page = catalogPage(site);
  const destination = business.catalogUrl || (page && sitePageUrl(site, page));
  const images = [...new Set([business.primaryImage, ...business.images.map(i => i.src)])]
    .filter(src => src !== "/images/placeholder-venue.webp").map(src => absolute(base, src));
  const closure = business.hours.temporaryClosure;
  const exceptions = business.hours.specialHours
    .filter(d => !closure || d.date < closure.start || d.date > closure.end)
    .flatMap(d => (d.closed ? [{ opens: "00:00", closes: "00:00" }] : d.periods)
      .map(period => ({ "@type": "OpeningHoursSpecification", validFrom: d.date, validThrough: d.date, ...period })));
  if (closure) exceptions.push({ "@type": "OpeningHoursSpecification", validFrom: closure.start, validThrough: closure.end, opens: "00:00", closes: "00:00" });
  const offers = business.menu.sections.flatMap(group => group.items.map(item => ({
    "@type": "Offer", url: item.url || undefined, itemOffered: { "@type": profile.key === "services" ? "Service" : "Product",
      image: item.image ? absolute(base, item.image) : undefined,
      name: item.name, description: item.description },
  })));
  const sameAs = business.socials.map((profile) => profile.url);

  return {
    "@context": "https://schema.org",
    "@type": business.schemaType,
    "@id": `${base}/#business`,
    name: business.name,
    legalName: business.legalName,
    url: `${base}/`,
    description: business.shortDescription,
    image: images.length ? images : undefined,
    telephone: business.contact.phone,
    email: business.contact.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: business.address.street,
      addressLocality: business.address.city,
      addressRegion: business.address.region,
      postalCode: business.address.postalCode,
      addressCountry: business.address.country,
    },
    geo: business.verified === false || (!business.geo.latitude && !business.geo.longitude) ? undefined : {
      "@type": "GeoCoordinates",
      latitude: business.geo.latitude,
      longitude: business.geo.longitude,
    },
    openingHoursSpecification: getStructuredOpeningHours({ hours: business.hours }),
    specialOpeningHoursSpecification: exceptions.length ? exceptions : undefined,
    priceRange: business.priceRange || undefined,
    servesCuisine: profile.food && business.cuisine.length > 0 ? business.cuisine : undefined,
    hasMenu: profile.food ? destination : undefined,
    hasOfferCatalog: !profile.food && offers.length ? {
      "@type": "OfferCatalog", name: profile.catalog, url: destination, itemListElement: offers,
    } : undefined,
    sameAs: sameAs.length > 0 ? sameAs : undefined,
    hasMap: business.contact.googleMapsUrl,
    acceptsReservations: profile.food ? business.acceptsReservations : undefined,
    areaServed: business.serviceAreas?.length
      ? business.serviceAreas.map(name => ({ "@type": "Place", name })) : undefined,
    slogan: business.tagline,
  };
}

export function buildWebPage(site: Site, page: SitePage) {
  const base = siteBaseUrl(site);
  const url = (site.status === "published" && page.seo?.canonical) || sitePageUrl(site, page);
  const answer = page.seo?.showAnswer && page.seo.answer?.trim();
  return {
    "@context": "https://schema.org",
    "@type": page.seo?.pageType || (page.slug === "about" ? "AboutPage" : page.slug === "visit" ? "ContactPage" : "WebPage"),
    "@id": `${url}#webpage`, url, name: page.seoTitle, description: page.seoDescription,
    isPartOf: { "@id": `${base}/#website` },
    about: { "@id": `${base}/#business`, "@type": site.business.schemaType, name: site.business.name },
    abstract: answer || undefined,
    citation: answer && page.seo?.sourceUrl ? page.seo.sourceUrl : undefined,
  };
}

export function buildSiteWebsiteJsonLd(site: Site) {
  const base = siteBaseUrl(site);
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${base}/#website`,
    name: site.business.name,
    url: `${base}/`,
    description: site.business.shortDescription,
    inLanguage: "en-US",
    publisher: { "@id": `${base}/#business` },
  };
}

export function buildSiteBreadcrumbJsonLd(site: Site, page: SitePage) {
  const base = siteBaseUrl(site);
  const items = [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: `${base}/`,
    },
  ];

  if (page.slug !== "home") {
    items.push({
      "@type": "ListItem",
      position: 2,
      name: page.title,
      item: sitePageUrl(site, page),
    });
  }

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items,
  };
}

export function buildSiteFaqJsonLd(site: Site, page: SitePage) {
  const hasFaq = page.sections.some((section) => !section.hidden && section.type === "faq");
  if (!hasFaq || site.business.faqs.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: site.business.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function siteCanonicalHost(site: Site): string | null {
  const domain = site.domains[0];
  return domain ? normaliseHost(domain) : null;
}

export function sitePathForPage(page: SitePage): string {
  return pagePath(page);
}
