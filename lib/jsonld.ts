import { getStructuredOpeningHours } from "@/lib/hours";
import { getLocationUrl, publishedLocations } from "@/lib/locations";
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import type { Location } from "@/lib/types";

export function buildBusinessJsonLd(location: Location) {
  const url = getLocationUrl(location);
  const images = location.images.map((image) => absoluteUrl(image.src));

  return {
    "@context": "https://schema.org",
    "@type": location.schemaType,
    "@id": `${url}#business`,
    name: location.name,
    legalName: location.legalName,
    url,
    description: location.shortDescription,
    image: images,
    telephone: location.contact.phone,
    email: location.contact.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: location.address.street,
      addressLocality: location.address.city,
      addressRegion: location.address.region,
      postalCode: location.address.postalCode,
      addressCountry: location.address.countryCode,
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: location.geo.latitude,
      longitude: location.geo.longitude,
    },
    openingHoursSpecification: getStructuredOpeningHours(location),
    priceRange: location.priceRange,
    servesCuisine: location.cuisine,
    menu: absoluteUrl(location.menu.url),
    sameAs: location.socialProfiles.map((profile) => profile.url),
    hasMap: location.contact.googleMapsUrl,
    acceptsReservations: location.acceptsReservations,
    areaServed: {
      "@type": "Place",
      name: location.address.neighbourhood,
    },
    slogan: location.tagline,
    foundingDate: String(location.establishedYear),
  };
}

export function buildBreadcrumbJsonLd(location: Location) {
  const url = getLocationUrl(location);

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: absoluteUrl("/"),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Locations",
        item: absoluteUrl("/locations"),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: location.name,
        item: url,
      },
    ],
  };
}

export function buildFaqJsonLd(location: Location) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: location.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function buildWebsiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: absoluteUrl("/"),
    description: SITE_DESCRIPTION,
    inLanguage: "en-US",
  };
}

export function buildLocationsItemListJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "SPINUP hospitality locations",
    numberOfItems: publishedLocations.length,
    itemListElement: publishedLocations.map((location, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: location.name,
      url: getLocationUrl(location),
    })),
  };
}
