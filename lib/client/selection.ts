import type { ClientAccount } from "./types";
import type { Site } from "../sites/types";
import { siteTechnology } from "../sites/plans";

export function finalizeSite(site: Site, account: ClientAccount, expected: Site, employee: boolean, assigned: boolean): Site {
  const { selectedPlan: plan, selectedThemeId: themeId, selectedTechnology: technology } = account;
  if (!technology || !plan || !themeId || site.id !== account.siteId || site.updatedAt !== expected.updatedAt ||
      site.status === "archived") throw Error("Site changed or unavailable. Refresh and try again.");
  if (employee && (!account.employeeId || assigned || site.isDemo || plan === "custom")) throw Error("Choose an available unassigned website.");
  const changed = themeId !== site.themeId || plan !== (site.plan ?? "starter") || technology !== siteTechnology(site);
  if (changed && (assigned || site.themeLocked || site.status === "published")) throw Error("This website is finalized. Ask the administrator to review its configuration.");
  return {
    ...site, plan, themeId, technology, themeLocked: true,
    deployment: changed ? undefined : site.deployment,
    store: (plan === "pro" || plan === "custom") && !site.store
      ? { enabled: true, currency: "USD", gateways: ["stripe", "paypal"] } : site.store,
    updatedAt: new Date().toISOString(),
  };
}
