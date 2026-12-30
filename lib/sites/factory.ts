import type { Site, SiteBusiness, SitePage, SiteSection, Theme, ThemeTier } from "@/lib/sites/types";
import { themeTechnology, type PlanKey } from "./plans";
import { industryFor, type BusinessKind } from "./industry";

export const PLACEHOLDER_IMAGE = "/images/placeholder-venue.webp";

export function nowIso(): string {
  return new Date().toISOString();
}

export function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function uniqueSlug(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const clean = slugify(base) || "site";
  if (!used.has(clean)) return clean;
  for (let index = 2; index < 500; index += 1) {
    const candidate = `${clean}-${index}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${clean}-${Date.now().toString(36)}`;
}

export function normaliseDomain(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .replace(/^www\./, "")
    .replace(/\.$/, "");
}

export function section(id: string, type: SiteSection["type"], data: Partial<SiteSection> = {}): SiteSection {
  return { id, type, ...data };
}

export function defaultHours() {
  const days = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ] as const;

  return {
    timezone: "America/New_York",
    note: "Hours are shown in local time.",
    days: days.map((day) => ({
      day,
      closed: day === "Monday",
      periods: day === "Monday" ? [] : [{ opens: "11:00", closes: "22:00" }],
    })),
    specialHours: [],
    temporaryClosure: null,
  };
}

type CreateSiteInput = {
  clientName: string;
  slug: string;
  themeId: string;
  plan?: PlanKey;
  name?: string;
  category?: string;
  schemaType?: BusinessKind;
  timezone?: string;
  city?: string;
  neighbourhood?: string;
  street?: string;
  region?: string;
  postalCode?: string;
  country?: string;
  phone?: string;
  email?: string;
  domain?: string | null;
  existingSlugs: string[];
};

export function createBlankSite(input: CreateSiteInput): Site {
  const stamp = nowIso();
  const name = (input.name || input.clientName).trim();
  const slug = uniqueSlug(input.slug || name, input.existingSlugs);
  const schemaType = input.schemaType ?? "Restaurant";
  const profile = industryFor(schemaType);
  const category = input.category?.trim() || profile.category;
  const city = input.city?.trim() || "City";
  const neighbourhood = input.neighbourhood?.trim() || "Neighbourhood";
  const street = input.street?.trim() || "Add street address";
  const region = input.region?.trim() || "State";
  const postalCode = input.postalCode?.trim() || "00000";
  const country = input.country?.trim() || "United States";
  const domain = input.domain ? normaliseDomain(input.domain) : null;
  const email = input.email?.trim() || `hello@${slug}.example`;
  const host = domain || `${slug}.example`;

  const shortDescription = `${name} is a ${category.toLowerCase()} in ${neighbourhood}, ${city}. Explore our ${profile.catalog.toLowerCase()}, opening hours and directions.`.slice(0, 200);
  const description = [
    `Visit ${name} at ${street} in ${neighbourhood}, ${city}. Contact us for details about our ${profile.catalog.toLowerCase()}.`,
  ];

  const heroImage = {
    id: newId("img"),
    src: PLACEHOLDER_IMAGE,
    alt: `${name} venue photography placeholder`,
    caption: "Add venue photography in the media library",
  };

  const business: SiteBusiness = {
    name,
    legalName: input.clientName.trim(),
    category,
    schemaType,
    tagline: `${category} in ${neighbourhood}, ${city}`,
    verified: false,
    shortDescription,
    description,
    address: { street, neighbourhood, city, region, postalCode, country },
    geo: { latitude: 0, longitude: 0 },
    contact: {
      phone: input.phone?.trim() || "+1 305 555 0100",
      phoneDisplay: input.phone?.trim() || "+1 305 555 0100",
      email,
      websiteUrl: `https://${host}`,
      reservationUrl: `mailto:${email}`,
      reservationLabel: profile.action,
      googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${street}, ${neighbourhood}, ${city}`,
      )}`,
      appleMapsUrl: `https://maps.apple.com/?q=${encodeURIComponent(
        `${street}, ${neighbourhood}, ${city}`,
      )}`,
    },
    hours: { ...defaultHours(), timezone: input.timezone || "America/New_York" },
    primaryImage: heroImage.src,
    primaryImageAlt: heroImage.alt,
    images: [],
    menu: {
      intro: `Explore our ${profile.catalog.toLowerCase()} at ${name} in ${neighbourhood}.`,
      sections: [],
    },
    faqs: [],
    socials: [],
    reviews: [],
    cuisine: [],
    priceRange: "",
    acceptsReservations: false,
  };

  const plan = input.plan ?? "starter";
  const pages = buildDefaultPages(name, business, plan);
  const seoTitle = `${name} | ${category} in ${neighbourhood}, ${city}`.slice(0, 80);
  const seoDescription = shortDescription.slice(0, 180);

  return {
    id: newId("site"),
    slug,
    clientName: input.clientName.trim(),
    isDemo: false,
    status: "draft",
    plan,
    themeLocked: false,
    ...(plan === "pro"
      ? {
          store: {
            enabled: true,
            currency: "USD",
            gateways: ["stripe", "paypal"],
            checkoutNote: "Configure live payment gateway keys before accepting orders.",
          },
        }
      : {}),
    themeId: input.themeId,
    labels: { reservations: profile.food ? "Inquiries" : "Contact", signature: profile.food ? "Signature" : "Featured",
      emptyMenu: `Contact us for information about our ${profile.catalog.toLowerCase()}.` },
    domains: domain ? [domain] : [],
    business,
    pages,
    cta: {
      enabled: true,
      eyebrow: `${neighbourhood}, ${city}`,
      title: `Visit ${name}`,
      body: "",
      primaryLabel: profile.action,
      primaryHref: "@contact",
      secondaryLabel: "Get directions",
      secondaryHref: "@directions",
      showSocial: true,
    },
    offPage: { activities: [] },
    seo: {
      title: seoTitle,
      description: seoDescription,
      ogImage: heroImage.src,
    },
    notes:
      "Created from the SPINUP admin panel. Replace placeholder copy, photography, hours and contact details before publishing.",
    createdAt: stamp,
    updatedAt: stamp,
    publishedAt: null,
  };
}

function buildDefaultPages(name: string, business: SiteBusiness, plan: PlanKey = "starter"): SitePage[] {
  const profile = industryFor(business.schemaType);
  const where = `${business.address.neighbourhood}, ${business.address.city}`;
  const homeDescription = business.shortDescription.slice(0, 180);
  const action = { primaryHref: "@contact", secondaryHref: "@directions" };
  const story = section("story", "text", { title: `About ${name}`, layout: "centered" });
  const catalog = section("catalog", "menu", { title: profile.heading });
  const gallery = section("gallery", "gallery", { title: `Inside ${name}` });
  const hours = section("hours", "hours", { title: "Opening hours" });
  const location = section("location", "location", { title: `Find us in ${where}` });
  const faq = section("faq", "faq", { title: "Frequently asked questions" });
  const contact = section("contact", "contact", { title: `Contact ${name}` });
  const reviews = section("reviews", "reviews", { title: "Customer reviews" });
  const blocks = {
    retail: [catalog, gallery, story], shops: [gallery, catalog, story],
    services: [catalog, story, gallery], restaurant: [story, catalog, gallery],
    bar: [catalog, gallery, story], cafe: [gallery, story, catalog],
  };

  const basePages: SitePage[] = [
    {
      id: "page_home",
      title: "Home",
      slug: "home",
      seoTitle: `${name} | ${business.category} in ${where}`.slice(0, 80),
      seoDescription: homeDescription,
      showInNav: false,
      sections: [
        section("home-hero", "hero", {
          title: name, emphasis: `${business.category} in ${where}`,
          primaryHref: "@contact", secondaryHref: "@catalog",
        }),
        ...blocks[profile.key], hours, location, contact, reviews, faq,
        section("home-cta", "cta", { title: `Visit ${name}`, ...action }),
      ],
    },
    {
      id: "page_menu",
      title: profile.catalog,
      slug: profile.slug,
      seoTitle: `${name} ${profile.catalog} | ${where}`.slice(0, 80),
      seoDescription: `Explore the ${profile.catalog.toLowerCase()} at ${name} in ${where}. Contact us for availability, prices and more information.`.slice(0, 180),
      showInNav: true,
      sections: [
        section("menu-hero", "hero", { title: `${name} ${profile.catalog}`, ...action }),
        catalog, contact,
      ],
    },
    {
      id: "page_about",
      title: "About",
      slug: "about",
      seoTitle: `About ${name} — ${where}`.slice(0, 80),
      seoDescription: `Learn about ${name}, a ${business.category.toLowerCase()} in ${where}. See photos, explore our story and plan your visit.`.slice(0, 180),
      showInNav: true,
      sections: [
        section("about-hero", "hero", { title: `About ${name}`, ...action }),
        story, gallery, reviews,
      ],
    },
    {
      id: "page_visit",
      title: "Visit",
      slug: "visit",
      seoTitle: `Visit ${name} — address, hours and directions`.slice(0, 80),
      seoDescription: `${name}, ${business.address.street}, ${where}. Opening hours, directions, phone and contact details.`.slice(
        0,
        180,
      ),
      showInNav: true,
      sections: [
        section("visit-hero", "hero", { title: `Visit ${name}`, primaryHref: "@directions" }),
        location, hours, contact, faq,
      ],
    },
  ];

  if (plan === "growth") {
    basePages.push(
      {
        id: "page_showcase",
        title: "Showcase",
        slug: "showcase",
        seoTitle: `${name} Showcase | ${where}`.slice(0, 80),
        seoDescription: `Browse featured services and products showcased by ${name} in ${where}. Contact us for details and pricing.`.slice(0, 180),
        showInNav: true,
        sections: [
          section("showcase-hero", "hero", { title: `${name} Showcase`, ...action }),
          catalog, gallery,
        ],
      },
      {
        id: "page_gallery",
        title: "Gallery",
        slug: "gallery",
        seoTitle: `${name} Gallery | ${where}`.slice(0, 80),
        seoDescription: `View photography of our products, services and space at ${name} in ${where}.`.slice(0, 180),
        showInNav: true,
        sections: [
          section("gallery-hero", "hero", { title: `${name} Gallery`, ...action }),
          gallery,
        ],
      },
      {
        id: "page_reviews",
        title: "Reviews",
        slug: "reviews",
        seoTitle: `${name} Reviews | ${where}`.slice(0, 80),
        seoDescription: `Read verified customer reviews and feedback for ${name} in ${where}.`.slice(0, 180),
        showInNav: true,
        sections: [
          section("reviews-hero", "hero", { title: "Customer reviews", ...action }),
          reviews,
        ],
      },
      {
        id: "page_faq",
        title: "FAQ",
        slug: "faq",
        seoTitle: `${name} FAQ | ${where}`.slice(0, 80),
        seoDescription: `Find answers to common questions about services, products and visits at ${name} in ${where}.`.slice(0, 180),
        showInNav: true,
        sections: [
          section("faq-hero", "hero", { title: "Frequently asked questions", ...action }),
          faq, contact,
        ],
      },
    );
  } else if (plan === "pro") {
    basePages.push(
      {
        id: "page_shop",
        title: "Shop",
        slug: "shop",
        seoTitle: `Shop ${name} | Online Store`.slice(0, 80),
        seoDescription: `Shop products online from ${name} in ${where}. Explore the range and contact us for availability and order details.`.slice(0, 180),
        showInNav: true,
        sections: [
          section("shop-hero", "hero", { title: `Shop ${name}`, primaryHref: "@catalog", secondaryHref: "@contact" }),
          catalog,
        ],
      },
      {
        id: "page_collections",
        title: profile.slug === "collections" ? "Featured collections" : "Collections",
        slug: profile.slug === "collections" ? "featured-collections" : "collections",
        seoTitle: `${name} Collections | Online Store`.slice(0, 80),
        seoDescription: `Explore curated product collections available in the ${name} online store.`.slice(0, 180),
        showInNav: true,
        sections: [
          section("collections-hero", "hero", { title: "Collections", ...action }),
          gallery, catalog,
        ],
      },
      {
        id: "page_shipping",
        title: "Shipping & Returns",
        slug: "shipping-returns",
        seoTitle: `${name} Shipping & Returns`.slice(0, 80),
        seoDescription: `Shipping rates, delivery timelines, payment options and return policy for ${name}.`.slice(0, 180),
        showInNav: true,
        sections: [
          section("shipping-hero", "hero", { title: "Shipping & Returns", ...action }),
          section("shipping-text", "text", { title: "Delivery & returns policy", layout: "centered" }),
          faq,
        ],
      },
      {
        id: "page_contact",
        title: "Contact",
        slug: "contact",
        seoTitle: `Contact ${name} | ${where}`.slice(0, 80),
        seoDescription: `Contact ${name} for order support, product inquiries and store assistance.`.slice(0, 180),
        showInNav: true,
        sections: [
          section("contact-hero", "hero", { title: `Contact ${name}`, ...action }),
          contact, location,
        ],
      },
    );
  }

  return basePages.map((page) => ({ ...page, seoDescription: page.seoDescription || homeDescription })) as SitePage[];
}

export function createPageDraft(title: string, slug: string, business: SiteBusiness): SitePage {
  const id = newId("page");
  const where = `${business.address.neighbourhood}, ${business.address.city}`;
  return {
    id,
    title,
    slug,
    seoTitle: `${title} | ${business.name} in ${where}`.slice(0, 80),
    seoDescription: `${title} at ${business.name} in ${where}. ${business.shortDescription}`.slice(0, 180),
    showInNav: true,
    sections: [
      section(newId("section"), "hero", {
        eyebrow: business.name,
        title,
        emphasis: where,
        primaryHref: "@contact", secondaryHref: "@directions",
        layout: "centered",
      }),
      section("contact", "contact", { title: `Contact ${business.name}` }),
    ],
  };
}

export function createBlankTheme(
  name: string,
  description: string,
  source?: Theme,
  tier?: ThemeTier,
): Theme {
  const stamp = nowIso();
  return {
    id: uniqueSlug(name, []),
    name,
    description,
    industry: source?.industry,
    technology: themeTechnology(source),
    exportEnabled: source?.exportEnabled,
    tier: tier ?? source?.tier ?? "1.0",
    tokens: source
      ? structuredClone(source.tokens)
      : {
          background: "#f7f4ed",
          surface: "#ffffff",
          ink: "#17201a",
          muted: "#5d655e",
          accent: "#a84a26",
          accentContrast: "#fff8f0",
          darkBackground: "#101a14",
          darkInk: "#f7f4ed",
          border: "#ddd5c7",
          radius: "0px",
          displayFont: "fraunces",
          bodyFont: "manrope",
          headingWeight: 500,
          letterSpacing: "-0.02em",
          layout: "editorial",
          buttonStyle: "solid",
          heroStyle: "full",
        },
    builtIn: false,
    createdAt: stamp,
    updatedAt: stamp,
  };
}
