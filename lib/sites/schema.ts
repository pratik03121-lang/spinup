import { z } from "zod";
import { chatConfigSchema } from "../chat/config";
import { formsSchema } from "./forms";
import { componentColors, sizes, palette } from "./design";
import { industryKeys, kindKeys, type Industry, type BusinessKind } from "./industry";
import { motions, ranges, type EffectKey } from "./effects";
import { deploymentSchema } from "./deployment";
import { themeTechnologies, paymentGatewayKeys, planKeys, themeTierKeys } from "./plans";
import { offPageStatuses, offPageTypes } from "./types";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const hexPattern = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const linkPattern =
  /^(?:https?:\/\/|mailto:|tel:|\/)[^\s]+$/;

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

export const openingDaySchema = z.object({
  day: dayOfWeekSchema,
  closed: z.boolean(),
  periods: z.array(openingPeriodSchema),
});

export const specialHourSchema = z.object({
  date: z.string().regex(datePattern),
  closed: z.boolean(),
  periods: z.array(openingPeriodSchema),
  note: z.string(),
});

export const temporaryClosureSchema = z
  .object({
    start: z.string().regex(datePattern),
    end: z.string().regex(datePattern),
    reason: z.string().min(1),
  })
  .nullable();

export const siteImageSchema = z.object({
  id: z.string().min(1),
  src: z.string().regex(/^\/(?:images|uploads)\//, "Use /images/... or /uploads/..."),
  alt: z.string().min(3),
  caption: z.string().default(""),
});

export const faqSchema = z.object({
  question: z.string().min(3),
  answer: z.string().min(3),
});

export const socialProfileSchema = z.object({
  platform: z.string().min(1),
  url: z.string().url(),
  handle: z.string().min(1),
});

export const reviewLinkSchema = z.object({
  platform: z.string().min(1),
  url: z.string().url(),
  label: z.string().min(1),
});

const ctaHrefSchema = z.union([
  z.literal(""),
  z.string().regex(/^(?:@(?:contact|directions|catalog)|https?:\/\/|mailto:|tel:|\/)[^\s]*$/, "Use @contact, @directions, @catalog, a path or a full URL"),
]);

export const siteCtaSchema = z.object({
  enabled: z.boolean().default(true),
  eyebrow: z.string().trim().max(120).default(""),
  title: z.string().trim().max(120).default(""),
  body: z.string().trim().max(500).default(""),
  primaryLabel: z.string().trim().max(80).default(""),
  primaryHref: ctaHrefSchema.default(""),
  secondaryLabel: z.string().trim().max(80).default(""),
  secondaryHref: ctaHrefSchema.default(""),
  showSocial: z.boolean().default(true),
});

export type SiteCtaInput = z.infer<typeof siteCtaSchema>;

export const offPageActivitySchema = z.object({
  id: z.string().min(1),
  type: z.enum(offPageTypes),
  title: z.string().trim().min(2).max(160),
  url: z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(2048)]).default(""),
  status: z.enum(offPageStatuses).default("planned"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").or(z.literal("")).default(""),
  notes: z.string().trim().max(1000).default(""),
});

export const competitorBacklinkSchema = z.object({
  sourceUrl: z.url({ protocol: /^https?$/ }).max(2048),
  sourceTitle: z.string().max(500).nullable(),
  targetUrl: z.url({ protocol: /^https?$/ }).max(2048),
  anchor: z.string().max(1000).nullable(),
  dofollow: z.boolean().nullable(),
  firstSeen: z.string().max(80).nullable(),
  lastSeen: z.string().max(80).nullable(),
  domainRank: z.number().int().min(0).max(100).nullable(),
});

export const competitorResearchSchema = z.object({
  id: z.string().min(1),
  domain: z.string().min(1).max(253),
  checkedAt: z.iso.datetime(),
  total: z.number().int().min(0).nullable(),
  backlinks: z.array(competitorBacklinkSchema).max(10000),
});

export const offPageSchema = z.object({
  activities: z.array(offPageActivitySchema).max(200).default([]),
  competitors: z.array(competitorResearchSchema).max(20).optional(),
}).superRefine((data, context) => {
  const backlinkCount = (data.competitors ?? []).reduce((total, research) => total + research.backlinks.length, 0);
  if (backlinkCount > 20000) {
    context.addIssue({
      code: "custom",
      path: ["competitors"],
      message: "A site can store at most 20,000 competitor backlink rows.",
    });
  }
});

export type OffPageActivityInput = z.infer<typeof offPageActivitySchema>;

export const menuItemSchema = z.object({
  image: z.string().regex(/^(?:\/(?:images|uploads)\/(?!.*\.\.)[^?#]+)?$/).optional(),
  imageAlt: z.string().max(300).optional(),
  url: z.union([z.literal(""), z.url({ protocol: /^https?$/ })]).optional(),
  name: z.string().min(1),
  description: z.string().min(1),
  price: z.string().optional(),
  dietary: z.array(z.string()).default([]),
  signature: z.boolean().default(false),
});

export const menuSectionSchema = z.object({
  title: z.string().min(1),
  description: z.string().default(""),
  items: z.array(menuItemSchema).min(1),
});

const numericEffects = Object.fromEntries(
  Object.entries(ranges).map(([key, [, min, max]]) =>
    [key, z.number().int().min(min).max(max)]),
) as Record<EffectKey, z.ZodNumber>;
const effectsSchema = z.object({
  ...numericEffects,
  motion: z.enum(motions),
  easing: z.enum(["linear", "ease-in-out", "ease-out"]),
}).partial();
const optionalImage = z.string().regex(/^(?:\/(?:images|uploads)\/(?!.*\.\.)[^?#]+)?$/).optional();

export const themeTokensSchema = z.object({
  components: z.object({
    ...Object.fromEntries(Object.keys(componentColors).map(key => [key, z.string().regex(hexPattern)])) as Record<keyof typeof componentColors, z.ZodString>,
    ...Object.fromEntries(Object.entries(sizes).map(([key, [, min, max]]) => [key, z.number().int().min(min).max(max)])) as Record<keyof typeof sizes, z.ZodNumber>,
    sticky: z.boolean(), uppercase: z.boolean(), stackForms: z.boolean(), mobileBar: z.boolean(),
  }).partial().optional(),
  effects: effectsSchema.optional(),
  heroImage: optionalImage,
  heroAlt: z.string().optional(),
  background: z.string().regex(hexPattern),
  surface: z.string().regex(hexPattern),
  ink: z.string().regex(hexPattern),
  muted: z.string().regex(hexPattern),
  accent: z.string().regex(hexPattern),
  accentContrast: z.string().regex(hexPattern),
  darkBackground: z.string().regex(hexPattern),
  darkInk: z.string().regex(hexPattern),
  border: z.string().regex(hexPattern),
  radius: z.string().min(1).max(24),
  displayFont: z.enum(["fraunces", "manrope", "archivo", "old-standard", "georgia", "system", "mono"]),
  bodyFont: z.enum(["fraunces", "manrope", "archivo", "old-standard", "georgia", "system", "mono"]),
  displayCase: z.enum(["none", "uppercase"]).optional(),
  headingWeight: z.number().int().min(300).max(800),
  letterSpacing: z.string().min(1).max(16),
  layout: z.enum(["editorial", "minimal", "classic", "bold"]),
  buttonStyle: z.enum(["solid", "outline", "pill"]),
  heroStyle: z.enum(["full", "split", "minimal"]),
});

export const themeSchema = z.object({
  industry: z.enum(industryKeys as [Industry, ...Industry[]]).optional(),
  technology: z.enum(themeTechnologies).optional(),
  active: z.boolean().optional(),
  version: z.string().max(40).optional(),
  thumbnail: z.string().regex(/^\/(images|samples|uploads)\/[\w.-]+$/).optional(),
  exportEnabled: z.boolean().optional(),
  tier: z.enum(themeTierKeys).optional(),
  id: z.string().min(1),
  name: z.string().min(2).max(60),
  description: z.string().min(10).max(200),
  tokens: themeTokensSchema,
  builtIn: z.boolean(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const sectionTypeSchema = z.enum([
  "hero",
  "text",
  "gallery",
  "menu",
  "hours",
  "location",
  "faq",
  "cta",
  "contact",
  "reviews",
  "shop",
]);

export const sectionSchema = z.object({
  hidden: z.boolean().optional(),
  label: z.string().trim().max(80).optional(),
  decorativeImage: z.boolean().optional(),
  palette: z.partialRecord(z.enum(Object.keys(palette) as (keyof typeof palette)[]), z.string().regex(hexPattern)).optional(),
  effects: effectsSchema.optional(),
  heroStyle: z.enum(["full", "split", "minimal"]).optional(),
  id: z.string().min(1),
  type: sectionTypeSchema,
  eyebrow: z.string().optional(),
  title: z.string().optional(),
  emphasis: z.string().optional(),
  body: z.array(z.string()).optional(),
  image: optionalImage,
  imageAlt: z.string().optional(),
  layout: z.enum(["image-left", "image-right", "centered"]).optional(),
  primaryLabel: z.string().optional(),
  primaryHref: z.string().optional(),
  secondaryLabel: z.string().optional(),
  secondaryHref: z.string().optional(),
  items: z.array(siteImageSchema).optional(),
  note: z.string().optional(),
});

export const pageSchema = z.object({
  seo: z.object({
    answerHeading: z.string().max(160).optional(),
    answer: z.string().max(700).optional(),
    showAnswer: z.boolean().optional(),
    sourceUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(2048)]).optional(),
    sourceTitle: z.string().max(150).optional(),
    audience: z.string().max(150).optional(),
    pageType: z.enum(["WebPage", "AboutPage", "ContactPage", "CollectionPage"]).optional(),
    focus: z.string().max(120).optional(),
    canonical: z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(2048)]).optional(),
    noIndex: z.boolean().optional(),
    noFollow: z.boolean().optional(),
    socialTitle: z.string().max(100).optional(),
    socialDescription: z.string().max(240).optional(),
    image: optionalImage,
    imageAlt: z.string().max(300).optional(),
    galleryAlts: z.record(z.string(), z.string().max(300)).optional(),
  }).optional(),
  id: z.string().min(1),
  title: z.string().min(2).max(80),
  slug: z.string().regex(slugPattern, "Use lowercase words separated by hyphens"),
  seoTitle: z.string().min(10).max(80),
  seoDescription: z.string().min(40).max(180),
  showInNav: z.boolean(),
  sections: z.array(sectionSchema).min(1),
});

export const siteBusinessSchema = z.object({
  name: z.string().min(1),
  legalName: z.string().min(1),
  category: z.string().min(1),
  schemaType: z.enum(kindKeys as [BusinessKind, ...BusinessKind[]]),
  landmarks: z.string().optional(),
  serviceAreas: z.array(z.string().trim().min(1).max(120)).max(50).optional(),
  transport: z.string().optional(),
  catalogUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/ })]).optional(),
  verified: z.boolean().optional(),
  testimonials: z.array(z.object({
    quote: z.string().trim().min(1), author: z.string().trim().min(1), source: z.url({ protocol: /^https?$/ }),
  })).optional(),
  tagline: z.string().min(1),
  shortDescription: z.string().min(20).max(200),
  description: z.array(z.string().min(20)).min(1),
  address: z.object({
    street: z.string().min(1),
    neighbourhood: z.string().min(1),
    city: z.string().min(1),
    region: z.string().min(1),
    postalCode: z.string().min(2),
    country: z.string().min(1),
  }),
  geo: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  contact: z.object({
    phone: z.string().min(3),
    phoneDisplay: z.string().min(3),
    email: z.string().email(),
    websiteUrl: z.string().url(),
    reservationUrl: z.string().regex(linkPattern),
    reservationLabel: z.string().min(1),
    googleMapsUrl: z.string().url(),
    appleMapsUrl: z.string().url(),
  }),
  hours: z.object({
    timezone: z.string().refine(value => {
      try { new Intl.DateTimeFormat("en-US", { timeZone: value }); return true; }
      catch { return false; }
    }, "Enter an IANA time zone such as America/Chicago"),
    note: z.string().min(1),
    days: z.array(openingDaySchema).length(7),
    specialHours: z.array(specialHourSchema),
    temporaryClosure: temporaryClosureSchema,
  }),
  primaryImage: z.string().regex(/^\/(?:images|uploads)\//),
  primaryImageAlt: z.string().min(3),
  images: z.array(siteImageSchema),
  menu: z.object({
    intro: z.string().min(1),
    sections: z.array(menuSectionSchema),
  }),
  faqs: z.array(faqSchema),
  socials: z.array(socialProfileSchema),
  reviews: z.array(reviewLinkSchema),
  cuisine: z.array(z.string()),
  priceRange: z.string().default(""),
  acceptsReservations: z.boolean(),
});

export const siteStoreSchema = z.object({
  enabled: z.boolean().default(true),
  currency: z.string().trim().min(3).max(3).default("USD"),
  gateways: z.array(z.enum(paymentGatewayKeys)).default([]),
  checkoutNote: z.string().trim().max(300).optional(),
  products: z.array(z.object({
    id: z.string().min(1).max(80),
    name: z.string().trim().min(1).max(160),
    priceCents: z.number().int().min(0).max(100000000),
    description: z.string().trim().max(500).optional(),
    image: z.string().regex(/^\/(?:images|uploads)\//).optional(),
    active: z.boolean().optional(),
  })).max(500).optional(),
});

export const siteSchema = z
  .object({
    logo: optionalImage,
    technology: z.enum(themeTechnologies).optional(),
    deployment: deploymentSchema.optional(),
    exports: z.array(z.object({ date: z.string(), kind: z.string(), revision: z.string() })).optional(),
    plan: z.enum(planKeys).optional(),
    themeLocked: z.boolean().optional(),
    store: siteStoreSchema.optional(),
    cta: siteCtaSchema.optional(),
    offPage: offPageSchema.optional(),
    forms: formsSchema.optional(),
    chat: chatConfigSchema.optional(),
    labels: z.record(z.string(), z.string().max(240)).optional(),
    footerText: z.string().max(240).optional(),
    hideCredit: z.boolean().optional(),
    id: z.string().min(1),
    slug: z.string().regex(slugPattern).max(60),
    clientName: z.string().min(1),
    isDemo: z.boolean().default(false),
    status: z.enum(["draft", "published", "archived"]),
    themeId: z.string().min(1),
    domainMeta: z.record(z.string(), z.object({
      status: z.enum(["pending", "verifying", "verified", "error"]),
      token: z.string().max(120).optional(),
      lastCheckedAt: z.string().max(40).optional(),
      error: z.string().max(300).optional(),
    })).optional(),
    domains: z.array(
      z
        .string()
        .min(3)
        .max(253)
        .regex(
          /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/,
          "Use a hostname without protocol or path, e.g. venue.com",
        ),
    ),
    business: siteBusinessSchema,
    pages: z.array(pageSchema).min(1),
    gscProperty: z.string().trim().max(300).optional(),
    // Phase C: multi-location / franchise (optional, additive)
    organizationId: z.string().max(80).optional(),
    brandId: z.string().max(80).optional(),
    locationCode: z.string().max(80).optional(),
    isLocation: z.boolean().optional(),
    inheritance: z.record(z.string(), z.enum(["inherited", "overridden", "locked"])).optional(),
    seo: z.object({
      googleVerification: z.string().max(256).optional(),
      bingVerification: z.string().max(256).optional(),
      title: z.string().min(10).max(80),
      description: z.string().min(40).max(180),
      ogImage: z.string().regex(/^\/(?:images|uploads)\//),
    }),
    notes: z.string().default(""),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
    publishedAt: z.string().nullable(),
  })
  .superRefine((site, ctx) => {
    const b = site.business;
    if (site.status === "published" && b.verified !== undefined) {
      if (!b.verified || (!b.geo.latitude && !b.geo.longitude)) {
        ctx.addIssue({ code: "custom", path: ["business"], message: "Enter verified coordinates and confirm the details under Business → Details before publishing." });
      }
      if (b.primaryImage.endsWith("/placeholder-venue.webp") || site.seo.ogImage.endsWith("/placeholder-venue.webp") ||
          b.contact.email.endsWith(".example") || b.contact.websiteUrl.endsWith(".example") || b.contact.reservationUrl.endsWith(".example") ||
          b.contact.phone === "+1 305 555 0100" || b.address.postalCode === "00000" || b.address.street === "Add street address") {
        ctx.addIssue({ code: "custom", path: ["business"], message: "Replace sample address, contact details, primary and social photos in Business and Settings before publishing." });
      }
    }
    const slugs = new Set<string>();
    for (const page of site.pages) {
      if (slugs.has(page.slug)) {
        ctx.addIssue({
          code: "custom",
          message: `Duplicate page slug "${page.slug}".`,
          path: ["pages"],
        });
      }
      slugs.add(page.slug);
    }
    if (!slugs.has("home")) {
      ctx.addIssue({
        code: "custom",
        message: "A site needs a page with the slug \"home\".",
        path: ["pages"],
      });
    }
    const domains = site.domains.map((domain) => domain.toLowerCase());
    if (new Set(domains).size !== domains.length) {
      ctx.addIssue({
        code: "custom",
        message: "Domains must be unique.",
        path: ["domains"],
      });
    }
  });

export const sitesDatabaseSchema = z.object({
  updated_at: z.string().min(1),
  sites: z.array(siteSchema),
}).superRefine(({ sites }, ctx) => {
  const owners = new Map<string, string>();
  sites.forEach((site, index) => {
    for (const domain of site.domains) {
      const key = domain.toLowerCase().replace(/^www\./, "");
      if (owners.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["sites", index, "domains"],
          message: `${domain} is already mapped to ${owners.get(key)}.`,
        });
      }
      owners.set(key, site.clientName);
    }
  });
});

export const themesDatabaseSchema = z.object({
  updated_at: z.string().min(1),
  themes: z.array(themeSchema).min(1),
});
