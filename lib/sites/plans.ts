export const planKeys = ["starter", "growth", "pro", "custom"] as const;
export const themeTierKeys = ["1.0", "2.0", "3.0"] as const;
export const themeTechnologies = ["nextjs", "wordpress-acf"] as const;
export type ThemeTechnology = (typeof themeTechnologies)[number];
export const paymentGatewayKeys = ["stripe", "paypal", "square", "razorpay"] as const;

export type PlanKey = (typeof planKeys)[number];
export type ThemeTier = (typeof themeTierKeys)[number];
export type PaymentGatewayKey = (typeof paymentGatewayKeys)[number];

export const themeTierMeta: Record<ThemeTier, { label: string; shortLabel: string; description: string }> = {
  "1.0": {
    label: "1.0 Basic",
    shortLabel: "1.0",
    description: "Focused 4-page local presence website with forms, social links and required CTA.",
  },
  "2.0": {
    label: "2.0 Showcase",
    shortLabel: "2.0",
    description: "8–10 page showcase website for services and products (no online checkout).",
  },
  "3.0": {
    label: "3.0 Online Store",
    shortLabel: "3.0",
    description: "Fully customizable e-commerce storefront with online store and payment gateways.",
  },
};

export const paymentGatewayLabels: Record<PaymentGatewayKey, string> = {
  stripe: "Stripe",
  paypal: "PayPal",
  square: "Square",
  razorpay: "Razorpay",
};

export type Plan = {
  key: PlanKey;
  tier: ThemeTier | "custom";
  name: string;
  description: string;
  maxPages: number;
  customDomains: boolean;
  aiSeo: boolean;
  geoAnswers: boolean;
  themeCustomization: boolean;
  offPageReport: boolean;
  reportExport: boolean;
  showcasePages: boolean;
  onlineStore: boolean;
};

/**
 * Product tiers. Limits are enforced in server actions, not only in the UI.
 * Existing records without a plan are treated as `custom` so a deployment
 * upgrade never locks content that was already built.
 */
export const plans: Record<PlanKey, Plan> = {
  starter: {
    key: "starter",
    tier: "1.0",
    name: "1.0 Basic (Starter)",
    description: "A focused four-page site with forms, social links and the required CTA.",
    maxPages: 4,
    customDomains: false,
    aiSeo: false,
    geoAnswers: false,
    themeCustomization: false,
    offPageReport: false,
    reportExport: false,
    showcasePages: false,
    onlineStore: false,
  },
  growth: {
    key: "growth",
    tier: "2.0",
    name: "2.0 Showcase (Growth)",
    description: "8–10 page website to showcase services and products with SEO/GEO tools.",
    maxPages: 10,
    customDomains: true,
    aiSeo: true,
    geoAnswers: true,
    themeCustomization: true,
    offPageReport: true,
    reportExport: true,
    showcasePages: true,
    onlineStore: false,
  },
  pro: {
    key: "pro",
    tier: "3.0",
    name: "3.0 Store (Pro)",
    description: "Fully customizable online store with payment gateways, unlimited pages and full SEO/GEO.",
    maxPages: 1000,
    customDomains: true,
    aiSeo: true,
    geoAnswers: true,
    themeCustomization: true,
    offPageReport: true,
    reportExport: true,
    showcasePages: true,
    onlineStore: true,
  },
  custom: {
    key: "custom",
    tier: "custom",
    name: "Custom / legacy",
    description: "No plan limits. Used for existing sites and bespoke agreements.",
    maxPages: 1000,
    customDomains: true,
    aiSeo: true,
    geoAnswers: true,
    themeCustomization: true,
    offPageReport: true,
    reportExport: true,
    showcasePages: true,
    onlineStore: true,
  },
};

export function planFor(site: { plan?: PlanKey }): Plan {
  return plans[site.plan ?? "custom"] ?? plans.custom;
}

export function themeTierOf(theme: { tier?: ThemeTier }): ThemeTier {
  return theme.tier ?? "1.0";
}

export function themesForPlan<T extends { tier?: ThemeTier; technology?: ThemeTechnology }>(themes: T[], plan: PlanKey, technology?: ThemeTechnology): T[] {
  const tier = plans[plan]?.tier ?? "custom";
  if (tier === "custom") return technology ? themes.filter((t) => !t.technology || t.technology === technology) : themes;
  const byTier = themes.filter((theme) => themeTierOf(theme) === tier);
  if (!technology || tier === "1.0") return byTier;
  return byTier.filter((theme) => !theme.technology || theme.technology === technology);
}

export function isPageLimitReached(site: { plan?: PlanKey; pages: unknown[] }): boolean {
  return site.pages.length >= planFor(site).maxPages;
}
