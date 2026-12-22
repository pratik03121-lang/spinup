import { z } from "zod";

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const dayOfWeekSchema = z.enum([
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
]);

export const openingPeriodSchema = z.object({
  opens: z.string().regex(timePattern, "Use 24-hour time, e.g. 17:30"),
  closes: z.string().regex(timePattern, "Use 24-hour time, e.g. 23:00"),
});

export const openingDaySchema = z
  .object({
    day: dayOfWeekSchema,
    closed: z.boolean(),
    periods: z.array(openingPeriodSchema),
  })
  .superRefine((value, ctx) => {
    if (value.closed && value.periods.length > 0) {
      ctx.addIssue({
        code: "custom",
        message: "A closed day cannot have opening periods.",
        path: ["periods"],
      });
    }
    if (!value.closed && value.periods.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "An open day needs at least one opening period.",
        path: ["periods"],
      });
    }
  });

export const specialHourSchema = z
  .object({
    date: z.string().regex(datePattern, "Use YYYY-MM-DD"),
    closed: z.boolean(),
    periods: z.array(openingPeriodSchema),
    note: z.string().min(1),
  })
  .superRefine((value, ctx) => {
    if (value.closed && value.periods.length > 0) {
      ctx.addIssue({
        code: "custom",
        message: "A closed date cannot have opening periods.",
        path: ["periods"],
      });
    }
    if (!value.closed && value.periods.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "An open special date needs at least one opening period.",
        path: ["periods"],
      });
    }
  });

const temporaryClosureSchema = z
  .object({
    start: z.string().regex(datePattern),
    end: z.string().regex(datePattern),
    reason: z.string().min(1),
  })
  .nullable();

const imageSchema = z.object({
  image_id: z.string().min(1),
  src: z.string().startsWith("/images/"),
  alt: z.string().min(10),
  caption: z.string().min(1),
  category: z.enum(["exterior", "interior", "food", "drinks", "atmosphere", "events"]),
  credit: z.string().min(1),
});

const menuItemSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  price: z.string().min(1).optional(),
  dietary: z.array(z.string()).default([]),
  signature: z.boolean().default(false),
});

const menuSectionSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  items: z.array(menuItemSchema).min(1),
});

const menuSchema = z.object({
  intro: z.string().min(1),
  sections: z.array(menuSectionSchema).min(1),
});

const reviewLinkSchema = z.object({
  platform: z.string().min(1),
  url: z.string().url(),
  label: z.string().min(1),
});

const testimonialSchema = z.object({
  quote: z.string().min(1),
  author: z.string().min(1),
  source: z.string().min(1),
  source_url: z.string().url().nullable(),
  date: z.string().regex(datePattern).nullable(),
  verified: z.boolean(),
});

const faqSchema = z.object({
  question: z.string().min(1),
  answer: z.string().min(1),
});

const landmarkSchema = z.object({
  name: z.string().min(1),
  distance: z.string().min(1),
  note: z.string().min(1),
});

const transportSchema = z.object({
  mode: z.string().min(1),
  detail: z.string().min(1),
});

const socialProfileSchema = z.object({
  platform: z.string().min(1),
  url: z.string().url(),
  handle: z.string().min(1),
});

const seoSchema = z.object({
  title: z.string().min(20).max(75),
  description: z.string().min(100).max(170),
  canonical_path: z.string().startsWith("/"),
  og_image: z.string().startsWith("/images/"),
  keywords: z.array(z.string().min(1)).default([]),
  robots: z.string().regex(/^(index|noindex),(follow|nofollow)$/),
});

const linkOrMailtoSchema = z.string().refine(
  (value) =>
    value.startsWith("mailto:") ||
    /^https?:\/\//.test(value) ||
    value.startsWith("/"),
  "Use an https:// URL, a mailto: link or a root-relative path",
);

export const rawLocationSchema = z
  .object({
    business_id: z.string().min(1),
    business_name: z.string().min(1),
    legal_name: z.string().min(1),
    business_category: z.string().min(1),
    schema_type: z.enum(["Restaurant", "BarOrPub", "CafeOrCoffeeShop", "LocalBusiness"]),
    tagline: z.string().min(1),
    short_description: z.string().min(40).max(160),
    description: z.array(z.string().min(40)).min(2),
    concept: z.string().min(20),
    atmosphere: z.string().min(20),
    experience: z.string().min(20),
    unique_details: z.array(z.string().min(1)).min(2),
    street_address: z.string().min(1),
    neighbourhood: z.string().min(1),
    neighbourhood_slug: z.string().regex(slugPattern),
    city: z.string().min(1),
    city_slug: z.string().regex(slugPattern),
    state_region: z.string().min(1),
    state_region_code: z.string().min(2).max(3),
    postal_code: z.string().min(3),
    country: z.string().min(1),
    country_code: z.string().length(2),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    telephone: z.string().regex(/^\+[1-9]\d{6,14}$/, "Use E.164 format, e.g. +13055550142"),
    telephone_display: z.string().min(7),
    email: z.string().email(),
    website_url: z.string().url(),
    reservation_url: linkOrMailtoSchema,
    reservation_label: z.string().min(1),
    accepts_reservations: z.boolean(),
    menu_url: linkOrMailtoSchema,
    primary_image: z.string().startsWith("/images/"),
    primary_image_alt: z.string().min(10),
    google_maps_url: z.string().url(),
    apple_maps_url: z.string().url(),
    google_place_id: z.string().min(1).nullable(),
    timezone: z.string().min(1),
    price_range: z.string().min(1),
    cuisine: z.array(z.string().min(1)).min(1),
    dietary_notes: z.array(z.string().min(1)).min(1),
    slug: z.string().regex(slugPattern),
    status: z.enum(["published", "draft"]),
    featured: z.boolean(),
    established_year: z.number().int().min(1800).max(2100),
    last_verified_at: z.string().regex(datePattern),
    opening_hours_note: z.string().min(1),
    opening_hours: z.array(openingDaySchema).length(7),
    special_hours: z.array(specialHourSchema),
    temporary_closure: temporaryClosureSchema,
    images: z.array(imageSchema).min(1),
    menu: menuSchema,
    reviews: z.object({
      links: z.array(reviewLinkSchema),
      testimonials: z.array(testimonialSchema),
    }),
    faqs: z.array(faqSchema).min(1),
    landmarks: z.array(landmarkSchema),
    transport: z.array(transportSchema),
    neighbourhood_intro: z.string().min(40),
    social_profiles: z.array(socialProfileSchema),
    seo: seoSchema,
  })
  .superRefine((value, ctx) => {
    const days = value.opening_hours.map((entry) => entry.day);
    if (new Set(days).size !== 7) {
      ctx.addIssue({
        code: "custom",
        message: "opening_hours must contain each day of the week exactly once.",
        path: ["opening_hours"],
      });
    }

    const imageSources = new Set(value.images.map((image) => image.src));
    if (!imageSources.has(value.primary_image)) {
      ctx.addIssue({
        code: "custom",
        message: "primary_image must match one of the gallery image sources.",
        path: ["primary_image"],
      });
    }
    if (!imageSources.has(value.seo.og_image)) {
      ctx.addIssue({
        code: "custom",
        message: "seo.og_image must match one of the gallery image sources.",
        path: ["seo", "og_image"],
      });
    }

    const expectedPath = `/locations/${value.city_slug}/${value.neighbourhood_slug}/${value.slug}`;
    if (value.seo.canonical_path !== expectedPath) {
      ctx.addIssue({
        code: "custom",
        message: `seo.canonical_path must be ${expectedPath}`,
        path: ["seo", "canonical_path"],
      });
    }

    const dates = value.special_hours.map((entry) => entry.date);
    if (new Set(dates).size !== dates.length) {
      ctx.addIssue({
        code: "custom",
        message: "special_hours contains duplicate dates.",
        path: ["special_hours"],
      });
    }

    if (value.temporary_closure) {
      const { start, end } = value.temporary_closure;
      if (end < start) {
        ctx.addIssue({
          code: "custom",
          message: "temporary_closure.end must be on or after start.",
          path: ["temporary_closure"],
        });
      }
    }
  });

export const databaseSchema = z
  .object({
    schema_version: z.literal("1.0"),
    updated_at: z.string().regex(datePattern),
    locations: z.array(rawLocationSchema).min(1),
  })
  .superRefine((value, ctx) => {
    const ids = value.locations.map((location) => location.business_id);
    const paths = value.locations.map((location) => location.seo.canonical_path);

    for (const [label, values] of [
      ["business_id", ids],
      ["canonical path", paths],
    ] as const) {
      const duplicates = values.filter((item, index) => values.indexOf(item) !== index);
      if (duplicates.length > 0) {
        ctx.addIssue({
          code: "custom",
          message: `Duplicate ${label}: ${[...new Set(duplicates)].join(", ")}`,
          path: ["locations"],
        });
      }
    }
  });

export type RawDatabase = z.infer<typeof databaseSchema>;
export type RawLocation = z.infer<typeof rawLocationSchema>;
export type RawOpeningDay = z.infer<typeof openingDaySchema>;
export type RawSpecialHour = z.infer<typeof specialHourSchema>;
export type RawImage = z.infer<typeof imageSchema>;
export type RawMenuItem = z.infer<typeof menuItemSchema>;
export type RawMenuSection = z.infer<typeof menuSectionSchema>;
export type RawTestimonial = z.infer<typeof testimonialSchema>;
