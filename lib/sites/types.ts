import type {
  Faq,
  MenuSection,
  OpeningDay,
  ReviewLink,
  SocialProfile,
  SpecialHour,
  TemporaryClosure,
} from "@/lib/types";
import type { PaymentGatewayKey, PlanKey, ThemeTier, ThemeTechnology } from "./plans";

export type { PaymentGatewayKey, PlanKey, ThemeTier };

export type Product = {
  id: string;
  name: string;
  priceCents: number;
  description?: string;
  image?: string;
  active?: boolean;
};

export type SiteStoreConfig = {
  enabled: boolean;
  currency: string;
  gateways: PaymentGatewayKey[];
  checkoutNote?: string;
  products?: Product[];
};

export type SiteStatus = "draft" | "published" | "archived";

export type SiteCta = {
  enabled?: boolean;
  eyebrow?: string;
  title?: string;
  body?: string;
  primaryLabel?: string;
  primaryHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  showSocial?: boolean;
};

export const offPageTypes = [
  "google_business",
  "citations",
  "backlinks",
  "social",
  "reviews",
  "content",
  "directories",
  "other",
] as const;

export const offPageStatuses = ["planned", "in_progress", "done"] as const;

export type OffPageType = (typeof offPageTypes)[number];
export type OffPageStatus = (typeof offPageStatuses)[number];

export type OffPageActivity = {
  id: string;
  type: OffPageType;
  title: string;
  url: string;
  status: OffPageStatus;
  date: string;
  notes: string;
};

export type CompetitorBacklink = {
  sourceUrl: string;
  sourceTitle: string | null;
  targetUrl: string;
  anchor: string | null;
  dofollow: boolean | null;
  firstSeen: string | null;
  lastSeen: string | null;
  domainRank: number | null;
};

export type CompetitorResearch = {
  id: string;
  domain: string;
  checkedAt: string;
  total: number | null;
  backlinks: CompetitorBacklink[];
};

export type OffPageData = {
  activities: OffPageActivity[];
  competitors?: CompetitorResearch[];
};

export type FontChoice =
  | "fraunces"
  | "manrope"
  | "archivo"
  | "old-standard"
  | "georgia"
  | "system"
  | "mono";

export type DisplayCase = "none" | "uppercase";

export type LayoutStyle = "editorial" | "minimal" | "classic" | "bold";

export type ButtonStyle = "solid" | "outline" | "pill";

export type HeroStyle = "full" | "split" | "minimal";

export type ThemeTokens = {
  components?: import("./design").Components;
  effects?: import("./effects").Effects;
  heroImage?: string;
  heroAlt?: string;
  background: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accentContrast: string;
  darkBackground: string;
  darkInk: string;
  border: string;
  radius: string;
  displayFont: FontChoice;
  bodyFont: FontChoice;
  displayCase?: DisplayCase;
  headingWeight: number;
  letterSpacing: string;
  layout: LayoutStyle;
  buttonStyle: ButtonStyle;
  heroStyle: HeroStyle;
};

export type Theme = {
  industry?: import("./industry").Industry;
  tier?: ThemeTier;
  technology?: ThemeTechnology;
  active?: boolean;
  version?: string;
  thumbnail?: string;
  exportEnabled?: boolean;
  id: string;
  name: string;
  description: string;
  tokens: ThemeTokens;
  builtIn: boolean;
  createdAt: string;
  updatedAt: string;
};

export type SiteImage = {
  id: string;
  src: string;
  alt: string;
  caption: string;
};

export type SiteBusiness = {
  name: string;
  legalName: string;
  category: string;
  schemaType: import("./industry").BusinessKind;
  landmarks?: string;
  serviceAreas?: string[];
  transport?: string;
  catalogUrl?: string;
  verified?: boolean;
  testimonials?: { quote: string; author: string; source: string }[];
  tagline: string;
  shortDescription: string;
  description: string[];
  address: {
    street: string;
    neighbourhood: string;
    city: string;
    region: string;
    postalCode: string;
    country: string;
  };
  geo: {
    latitude: number;
    longitude: number;
  };
  contact: {
    phone: string;
    phoneDisplay: string;
    email: string;
    websiteUrl: string;
    reservationUrl: string;
    reservationLabel: string;
    googleMapsUrl: string;
    appleMapsUrl: string;
  };
  hours: {
    timezone: string;
    note: string;
    days: OpeningDay[];
    specialHours: SpecialHour[];
    temporaryClosure: TemporaryClosure;
  };
  primaryImage: string;
  primaryImageAlt: string;
  images: SiteImage[];
  menu: {
    intro: string;
    sections: MenuSection[];
  };
  faqs: Faq[];
  socials: SocialProfile[];
  reviews: ReviewLink[];
  cuisine: string[];
  priceRange: string;
  acceptsReservations: boolean;
};

export type SectionType =
  | "hero"
  | "text"
  | "gallery"
  | "menu"
  | "hours"
  | "location"
  | "faq"
  | "cta"
  | "contact"
  | "reviews"
  | "shop";

export type SectionLayout = "image-left" | "image-right" | "centered";

export type SiteSection = {
  hidden?: boolean;
  label?: string;
  decorativeImage?: boolean;
  palette?: import("./design").Palette;
  effects?: import("./effects").Effects;
  heroStyle?: HeroStyle;
  id: string;
  type: SectionType;
  eyebrow?: string;
  title?: string;
  emphasis?: string;
  body?: string[];
  image?: string;
  imageAlt?: string;
  layout?: SectionLayout;
  primaryLabel?: string;
  primaryHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  items?: SiteImage[];
  note?: string;
};

export type SitePage = {
  seo?: {
    answerHeading?: string;
    answer?: string;
    showAnswer?: boolean;
    sourceUrl?: string;
    sourceTitle?: string;
    audience?: string;
    pageType?: "WebPage" | "AboutPage" | "ContactPage" | "CollectionPage";
    focus?: string;
    canonical?: string;
    noIndex?: boolean;
    noFollow?: boolean;
    socialTitle?: string;
    socialDescription?: string;
    image?: string;
    imageAlt?: string;
    galleryAlts?: Record<string, string>;
  };
  id: string;
  title: string;
  slug: string;
  seoTitle: string;
  seoDescription: string;
  showInNav: boolean;
  sections: SiteSection[];
};

export type SiteSeo = {
  googleVerification?: string;
  bingVerification?: string;
  title: string;
  description: string;
  ogImage: string;
};

export type Site = {
  chat?: import("../chat/config").ChatConfig;
  plan?: PlanKey;
  technology?: ThemeTechnology;
  deployment?: import("./deployment").Deployment;
  exports?: { date: string; kind: string; revision: string }[];
  themeLocked?: boolean;
  store?: SiteStoreConfig;
  cta?: SiteCta;
  offPage?: OffPageData;
  forms?: import("./forms").FormSettings;
  labels?: import("./labels").SiteLabels;
  logo?: string;
  footerText?: string;
  hideCredit?: boolean;
  id: string;
  slug: string;
  clientName: string;
  isDemo: boolean;
  status: SiteStatus;
  themeId: string;
  domains: string[];
  domainMeta?: import("./domains").DomainMetaMap;
  gscProperty?: string;
  // Phase C: multi-location / franchise (optional, additive)
  organizationId?: string;
  brandId?: string;
  locationCode?: string;
  isLocation?: boolean;
  /** Per-field inheritance marker for brand-managed sites. */
  inheritance?: Record<string, "inherited" | "overridden" | "locked">;
  business: SiteBusiness;
  pages: SitePage[];
  seo: SiteSeo;
  notes: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};

export type SitesDatabase = {
  updated_at: string;
  sites: Site[];
};

export type ThemesDatabase = {
  updated_at: string;
  themes: Theme[];
};
