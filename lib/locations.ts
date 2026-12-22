import rawDatabase from "@/data/locations.json";
import { databaseSchema, type RawLocation } from "@/lib/schema";
import { absoluteUrl } from "@/lib/site";
import type { DayOfWeek, Location } from "@/lib/types";

const parsed = databaseSchema.safeParse(rawDatabase);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".") || "database"}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid location database:\n${details}`);
}

const database = parsed.data;

function mapLocation(raw: RawLocation): Location {
  return {
    id: raw.business_id,
    name: raw.business_name,
    legalName: raw.legal_name,
    category: raw.business_category,
    schemaType: raw.schema_type,
    tagline: raw.tagline,
    shortDescription: raw.short_description,
    description: raw.description,
    concept: raw.concept,
    atmosphere: raw.atmosphere,
    experience: raw.experience,
    uniqueDetails: raw.unique_details,
    slug: raw.slug,
    citySlug: raw.city_slug,
    neighbourhoodSlug: raw.neighbourhood_slug,
    path: raw.seo.canonical_path,
    address: {
      street: raw.street_address,
      neighbourhood: raw.neighbourhood,
      city: raw.city,
      region: raw.state_region,
      regionCode: raw.state_region_code,
      postalCode: raw.postal_code,
      country: raw.country,
      countryCode: raw.country_code,
    },
    geo: {
      latitude: raw.latitude,
      longitude: raw.longitude,
    },
    contact: {
      phone: raw.telephone,
      phoneDisplay: raw.telephone_display,
      email: raw.email,
      websiteUrl: raw.website_url,
      reservationUrl: raw.reservation_url,
      reservationLabel: raw.reservation_label,
      menuUrl: raw.menu_url,
      googleMapsUrl: raw.google_maps_url,
      appleMapsUrl: raw.apple_maps_url,
      googlePlaceId: raw.google_place_id,
    },
    hours: {
      timezone: raw.timezone,
      note: raw.opening_hours_note,
      days: raw.opening_hours,
      specialHours: raw.special_hours,
      temporaryClosure: raw.temporary_closure,
    },
    cuisine: raw.cuisine,
    priceRange: raw.price_range,
    acceptsReservations: raw.accepts_reservations,
    dietaryNotes: raw.dietary_notes,
    primaryImage: raw.primary_image,
    primaryImageAlt: raw.primary_image_alt,
    images: raw.images.map((image) => ({
      id: image.image_id,
      src: image.src,
      alt: image.alt,
      caption: image.caption,
      category: image.category,
      credit: image.credit,
    })),
    menu: {
      intro: raw.menu.intro,
      url: raw.menu_url,
      sections: raw.menu.sections.map((section) => ({
        title: section.title,
        description: section.description,
        items: section.items.map((item) => ({
          name: item.name,
          description: item.description,
          price: item.price,
          dietary: item.dietary,
          signature: item.signature,
        })),
      })),
    },
    reviews: {
      links: raw.reviews.links,
      testimonials: raw.reviews.testimonials.map((testimonial) => ({
        quote: testimonial.quote,
        author: testimonial.author,
        source: testimonial.source,
        sourceUrl: testimonial.source_url,
        date: testimonial.date,
        verified: testimonial.verified,
      })),
    },
    faqs: raw.faqs,
    landmarks: raw.landmarks,
    transport: raw.transport,
    neighbourhoodIntro: raw.neighbourhood_intro,
    socialProfiles: raw.social_profiles,
    seo: {
      title: raw.seo.title,
      description: raw.seo.description,
      canonicalPath: raw.seo.canonical_path,
      ogImage: raw.seo.og_image,
      keywords: raw.seo.keywords,
      robots: raw.seo.robots,
    },
    status: raw.status,
    featured: raw.featured,
    establishedYear: raw.established_year,
    lastVerifiedAt: raw.last_verified_at,
  };
}

export const locations: Location[] = database.locations.map(mapLocation);

export const publishedLocations: Location[] = locations.filter(
  (location) => location.status === "published",
);

export const databaseUpdatedAt = database.updated_at;

export function getLocationPath(location: Location): string {
  return location.path;
}

export function getLocationUrl(location: Location): string {
  return absoluteUrl(location.path);
}

export function getLocationByPath(
  city: string,
  neighbourhood: string,
  slug: string,
): Location | undefined {
  const normalise = (value: string) => value.toLowerCase();
  return publishedLocations.find(
    (location) =>
      normalise(location.citySlug) === normalise(city) &&
      normalise(location.neighbourhoodSlug) === normalise(neighbourhood) &&
      normalise(location.slug) === normalise(slug),
  );
}

export function getLocationBySlug(slug: string): Location | undefined {
  return publishedLocations.find((location) => location.slug === slug);
}

export function getFeaturedLocations(): Location[] {
  return publishedLocations.filter((location) => location.featured);
}

export function getOtherLocations(current: Location, limit = 2): Location[] {
  const others = publishedLocations.filter((location) => location.id !== current.id);
  return [...others]
    .sort((a, b) => {
      const aSameCity = a.citySlug === current.citySlug ? 1 : 0;
      const bSameCity = b.citySlug === current.citySlug ? 1 : 0;
      if (aSameCity !== bSameCity) return bSameCity - aSameCity;
      return Number(b.featured) - Number(a.featured);
    })
    .slice(0, limit);
}

export function formatAddressLines(location: Location): string[] {
  return [
    location.address.street,
    `${location.address.neighbourhood}, ${location.address.city} ${location.address.postalCode}`,
    `${location.address.region}, ${location.address.country}`,
  ];
}

export function formatAddressInline(location: Location): string {
  return formatAddressLines(location).join(", ");
}

export function getMapEmbedUrl(location: Location): string {
  const { latitude, longitude } = location.geo;
  return `https://www.google.com/maps?q=${latitude},${longitude}&z=16&output=embed`;
}

export function getMapEmbedTitle(location: Location): string {
  return `Google Map showing ${location.name} at ${formatAddressInline(location)}`;
}

export function getDayHours(location: Location, day: DayOfWeek) {
  return location.hours.days.find((entry) => entry.day === day);
}

export function getLocationStats() {
  const cities = new Set(
    publishedLocations.map((location) => location.address.city),
  );
  const neighbourhoods = new Set(
    publishedLocations.map(
      (location) => `${location.address.city}:${location.address.neighbourhood}`,
    ),
  );
  return {
    locations: publishedLocations.length,
    cities: cities.size,
    neighbourhoods: neighbourhoods.size,
  };
}

export function getCityGroups() {
  const groups = new Map<string, { name: string; slug: string; locations: Location[] }>();
  for (const location of publishedLocations) {
    const key = location.citySlug;
    const existing = groups.get(key);
    if (existing) {
      existing.locations.push(location);
    } else {
      groups.set(key, {
        name: location.address.city,
        slug: location.citySlug,
        locations: [location],
      });
    }
  }
  return [...groups.values()];
}
