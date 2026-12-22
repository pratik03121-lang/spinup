export const planKeys = ["starter", "growth", "pro", "custom"] as const;

export type PlanKey = (typeof planKeys)[number];

export type Plan = {
  key: PlanKey;
  name: string;
  description: string;
  maxPages: number;
  customDomains: boolean;
  aiSeo: boolean;
  geoAnswers: boolean;
  themeCustomization: boolean;
  offPageReport: boolean;
  reportExport: boolean;
};

/**
 * Product tiers. Limits are enforced in server actions, not only in the UI.
 * Existing records without a plan are treated as `custom` so a deployment
 * upgrade never locks content that was already built.
 */
export const plans: Record<PlanKey, Plan> = {
  starter: {
    key: "starter",
    name: "Starter",
    description: "A focused four-page site with forms, social links and the required CTA.",
    maxPages: 4,
    customDomains: false,
    aiSeo: false,
    geoAnswers: false,
    themeCustomization: false,
    offPageReport: false,
    reportExport: false,
  },
  growth: {
    key: "growth",
    name: "Growth",
    description: "More pages, a custom domain and the full SEO/GEO workflow.",
    maxPages: 10,
    customDomains: true,
    aiSeo: true,
    geoAnswers: true,
    themeCustomization: true,
    offPageReport: true,
    reportExport: true,
  },
  pro: {
    key: "pro",
    name: "Pro",
    description: "Unlimited pages and every design, SEO, GEO and reporting feature.",
    maxPages: 1000,
    customDomains: true,
    aiSeo: true,
    geoAnswers: true,
    themeCustomization: true,
    offPageReport: true,
    reportExport: true,
  },
  custom: {
    key: "custom",
    name: "Custom / legacy",
    description: "No plan limits. Used for existing sites and bespoke agreements.",
    maxPages: 1000,
    customDomains: true,
    aiSeo: true,
    geoAnswers: true,
    themeCustomization: true,
    offPageReport: true,
    reportExport: true,
  },
};

export function planFor(site: { plan?: PlanKey }): Plan {
  return plans[site.plan ?? "custom"] ?? plans.custom;
}

export function isPageLimitReached(site: { plan?: PlanKey; pages: unknown[] }): boolean {
  return site.pages.length >= planFor(site).maxPages;
}
