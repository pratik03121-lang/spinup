"use server";

import { promises as fs } from "node:fs";
import path from "node:path";
import { defaultLabels } from "@/lib/sites/labels";
import { formsSchema, isLeadStatus } from "@/lib/sites/forms";
import { deleteLead, updateLead } from "@/lib/sites/store";
import { prepareIndustrySite, orderHome, layouts } from "@/lib/sites/layouts";
import type { Industry } from "@/lib/sites/industry";
import { launchIssues } from "@/lib/export/content";
import { preflightSite } from "@/lib/sites/preflight";
import { recordAudit } from "@/lib/sites/audit-log";
import { appendVersion, getVersion, parseSnapshot } from "@/lib/sites/history";

function auditAdmin(action: string, entityType: string, entityId: string, summary: string) {
  return recordAudit({ actorType: "admin", actorId: "master-admin", action, entityType, entityId, summary });
}
import { applyDesign, clientsForSite } from "@/lib/client/store";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  ADMIN_COOKIE,
  ADMIN_SESSION_MAX_AGE,
  adminAuthEnabled,
  assertAdmin,
  changeAdminPassword,
  createSessionToken,
  resetAdminPassword,
  verifyAdminPassword,
} from "@/lib/admin/auth";
import {
  createBlankSite,
  createBlankTheme,
  createPageDraft,
  newId,
  normaliseDomain,
  nowIso,
  slugify,
  uniqueSlug,
} from "@/lib/sites/factory";
import {
  competitorResearchSchema,
  offPageActivitySchema,
  pageSchema,
  siteBusinessSchema,
  siteCtaSchema,
  themeSchema,
} from "@/lib/sites/schema";
import { parseBacklinkCsv } from "@/lib/sites/backlink-csv";
import { fetchHoneybBacklinks } from "@/lib/sites/honeyb-backlinks";
import { compatible, technologyFor, paymentGatewayKeys, planFor, planKeys, plans, themeTierKeys, themeTierOf, type PaymentGatewayKey, type ThemeTier } from "@/lib/sites/plans";
import { offPageStatuses, type OffPageStatus } from "@/lib/sites/types";
import {
  deleteSite,
  deleteTheme,
  getSite,
  getTheme,
  readSites,
  readThemes,
  updateSite,
  upsertSite,
  upsertTheme,
} from "@/lib/sites/store";
import type {
  CompetitorBacklink,
  CompetitorResearch,
  PlanKey,
  Site,
  SiteBusiness,
  SitePage,
  Theme,
} from "@/lib/sites/types";
import type { BusinessKind } from "@/lib/sites/industry";

export type ActionState = {
  ok: boolean;
  message?: string;
};

function fail(error: unknown): ActionState {
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as NodeJS.ErrnoException).code)
      : "";
  if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
    return {
      ok: false,
      message:
        "Cannot save changes because data/ is read-only or not writable on this server. Edit sites locally or use persistent writable storage.",
    };
  }
  return {
    ok: false,
    message: error instanceof Error ? error.message : "Something went wrong.",
  };
}

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

export async function saveFormsAction(_: ActionState, data: FormData): Promise<ActionState> {
  await assertAdmin();
  const id = field(data, "siteId");
  const result = formsSchema.safeParse({ ...Object.fromEntries(data),
    contact: data.has("contact"), subscribe: data.has("subscribe"), phone: data.has("phone") });
  if (!result.success) return { ok: false, message: result.error.issues.map(i => `${i.path}: ${i.message}`).join(" · ") };
  try {
    const saved = await updateSite(id, site => ({ ...site, forms: result.data }));
    revalidatePath(`/admin/sites/${id}`);
    revalidatePath(`/sites/${saved.slug}`, "layout");
    return { ok: true, message: "Form settings saved." };
  } catch (error) { return fail(error); }
}

export async function removeLeadAction(data: FormData) {
  await assertAdmin();
  const id = field(data, "siteId");
  const entry = field(data, "entry");
  await deleteLead(id, entry);
  await auditAdmin("lead.deleted", "site", id, `Deleted inbox entry ${entry}`);
  revalidatePath(`/admin/sites/${id}`);
  revalidatePath(`/admin/inbox`);
}

export async function updateLeadAction(data: FormData) {
  await assertAdmin();
  const id = field(data, "siteId");
  const entry = field(data, "entry");
  const status = field(data, "status");
  if (!isLeadStatus(status)) throw new Error("Invalid lead status.");
  const note = field(data, "note");
  await updateLead(
    id, entry,
    { status, assigneeEmployeeId: data.has("assigneeEmployeeId") ? field(data, "assigneeEmployeeId") || null : undefined },
    note ? { by: "Admin", actor: "admin", text: note } : undefined,
  );
  await auditAdmin("lead.updated", "site", id, `Lead ${entry} set to ${status}${note ? " with note" : ""}`);
  revalidatePath(`/admin/sites/${id}`);
  revalidatePath(`/admin/inbox`);
}

export async function customizeSiteTheme(data: FormData) {
  await assertAdmin();
  const site = await getSite(field(data, "siteId"));
  if (!site) throw new Error("Unknown site");
  if (!planFor(site).themeCustomization) {
    redirect(`/admin/sites/${site.id}?tab=theme&locked=theme`);
  }
  const theme = await getTheme(site.themeId);
  if (!theme) throw new Error("Unknown theme");
  const name = `${site.business.name} · ${theme.name}`.slice(0, 60);
  const copy = createBlankTheme(name, theme.description, theme);
  copy.id = await uniqueThemeId(name);
  await upsertTheme(copy);
  await applyDesign(site,{...site,themeId:copy.id});
  revalidatePath(`/admin/sites/${site.id}`);
  redirect(`/admin/themes/${copy.id}`);
}

function parseDomains(value: string): string[] {
  const entries = value
    .split(/[\n,]+/)
    .map(normaliseDomain)
    .filter(Boolean);
  return [...new Set(entries)];
}

async function uniqueSiteSlug(candidate: string, ignoreId?: string): Promise<string> {
  const sites = await readSites();
  return uniqueSlug(
    candidate,
    sites.filter((site) => site.id !== ignoreId).map((site) => site.slug),
  );
}

async function uniqueThemeId(candidate: string): Promise<string> {
  const themes = await readThemes();
  return uniqueSlug(candidate, themes.map((theme) => theme.id));
}

/* Auth -------------------------------------------------------------------- */

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await adminAuthEnabled())) {
    return {
      ok: false,
      message:
        "Admin access is disabled. Set ADMIN_PASSWORD in the environment before signing in.",
    };
  }

  const password = String(formData.get("password") ?? "");
  if (!(await verifyAdminPassword(password))) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    return { ok: false, message: "Incorrect password." };
  }

  const store = await cookies();
  store.set(ADMIN_COOKIE, createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE,
  });

  redirect("/admin");
}

export async function changeAdminPasswordAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await assertAdmin();
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");
  if (password !== confirm) return { ok: false, message: "The two new passwords do not match." };

  const result = await changeAdminPassword(currentPassword, password);
  if (!result.ok) return result;

  const store = await cookies();
  store.set(ADMIN_COOKIE, createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE,
  });
  return { ok: true, message: "Your password has been changed." };
}

export async function resetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const recoveryCode = String(formData.get("recoveryCode") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");

  if (password !== confirm) {
    return { ok: false, message: "The two passwords do not match." };
  }

  const result = await resetAdminPassword(recoveryCode, password);
  if (!result.ok) return { ok: false, message: result.message };

  redirect("/admin/login?reset=1");
}

export async function logoutAction(): Promise<void> {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
  redirect("/admin/login");
}

/* Sites ------------------------------------------------------------------- */

export async function createSiteAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let destination = "";
  try {
    await assertAdmin();
    const clientName = field(formData, "clientName");
    if (clientName.length < 2) return { ok: false, message: "Add the client or venue name (at least 2 characters)." };

    const sites = await readSites();
    const themes = await readThemes();
    const requestedPlan = field(formData, "plan") || "starter";
    if (!planKeys.includes(requestedPlan as PlanKey)) {
      return { ok: false, message: "Choose a valid plan." };
    }
    const plan = plans[requestedPlan as PlanKey];
    const themeId = field(formData, "themeId");
    if (!themeId) return {ok:false,message:"Choose a compatible design."};
    const selectedTheme = themes.find((theme) => theme.id === themeId);
    if (!selectedTheme) {
      return { ok: false, message: "Choose a valid theme." };
    }
    const technology = technologyFor(plan.key, formData.get("technology"));
    if (!technology || !compatible(plan.key, selectedTheme, technology)) return { ok: false, message: "Select a technology and compatible design." };
    if (plan.tier !== "custom" && themeTierOf(selectedTheme) !== plan.tier) {
      return {
        ok: false,
        message: `"${selectedTheme.name}" belongs to plan ${themeTierOf(selectedTheme)}. Select a ${plan.tier} theme for ${plan.name}.`,
      };
    }
    const rawDomain = field(formData, "domain");
    if (rawDomain && !plan.customDomains) {
      return { ok: false, message: `${plan.name} does not include a custom domain. Leave the domain blank or choose Growth/Pro.` };
    }
    const domain = rawDomain ? normaliseDomain(rawDomain) : null;
    if (domain) {
      const validDomain =
        /^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(domain);
      if (!validDomain) {
        return { ok: false, message: "Enter a valid domain hostname such as venue.com (no spaces or paths)." };
      }
      const conflict = sites.find((entry) =>
        entry.domains.some((existing) => normaliseDomain(existing) === domain),
      );
      if (conflict) {
        return { ok: false, message: `That domain is already mapped to ${conflict.clientName}.` };
      }
    }

    const phone = field(formData, "phone");
    if (phone && phone.length < 3) {
      return { ok: false, message: "Enter a valid phone number (at least 3 characters) or leave it blank." };
    }

    const postalCode = field(formData, "postalCode");
    if (postalCode && postalCode.length < 2) {
      return { ok: false, message: "Enter a valid ZIP / postal code (at least 2 characters) or leave it blank." };
    }

    const rawSlug = field(formData, "slug") || clientName;
    const cleanedSlug = slugify(rawSlug);
    if (!cleanedSlug) {
      return { ok: false, message: "Enter a valid preview slug using letters, numbers and hyphens." };
    }

    const site = createBlankSite({
      clientName,
      name: field(formData, "name") || clientName,
      slug: cleanedSlug,
      themeId,
      plan: plan.key,
      category: field(formData, "category"),
      schemaType: (field(formData, "schemaType") || "Restaurant") as BusinessKind,
      timezone: field(formData, "timezone"),
      city: field(formData, "city"),
      neighbourhood: field(formData, "neighbourhood"),
      street: field(formData, "street"),
      region: field(formData, "region"),
      postalCode,
      country: field(formData, "country"),
      phone,
      email: field(formData, "email"),
      domain,
      existingSlugs: sites.map((entry) => entry.slug),
    });

    site.technology = technology;
    if (plan.key==="growth" || plan.key==="pro") prepareIndustrySite(site);
    await upsertSite(site);
    await auditAdmin("site.created", "site", site.id, `Created site ${site.business.name} (${plan.key}/${technology})`);
    revalidatePath("/admin/sites");
    revalidatePath("/admin");
    revalidatePath("/admin/themes");
    destination = `/admin/sites/${site.id}`;
  } catch (error) {
    return fail(error);
  }
  redirect(destination);
}

export async function saveSiteSettingsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertAdmin();
    const id = field(formData, "siteId");
    const site = await getSite(id);
    if (!site) return { ok: false, message: "Site not found." };

    const themes = await readThemes();
    const themeId = field(formData, "themeId");
    if (!themes.some((theme) => theme.id === themeId)) {
      return { ok: false, message: "Choose a valid theme." };
    }

    const requestedSlug = field(formData, "slug") || site.slug;
    const slug = await uniqueSiteSlug(requestedSlug, site.id);
    if (slug !== requestedSlug) {
      return {
        ok: false,
        message: `The slug "${requestedSlug}" is already in use. Try "${slug}".`,
      };
    }

    const status = field(formData, "status") as Site["status"];
    if (!["draft", "published", "archived"].includes(status)) {
      return { ok: false, message: "Choose a valid status." };
    }

    const domains = parseDomains(field(formData, "domains"));
    if (domains.length > 0) {
      const conflict = (await readSites()).find(
        (entry) => entry.id !== site.id && entry.domains.some((domain) => domains.includes(normaliseDomain(domain))),
      );
      if (conflict) {
        return {
          ok: false,
          message: `That domain is already mapped to ${conflict.clientName}.`,
        };
      }
    }

    const requestedPlan = field(formData, "plan") || site.plan || "custom";
    if (!planKeys.includes(requestedPlan as PlanKey)) {
      return { ok: false, message: "Choose a valid plan." };
    }
    const plan = plans[requestedPlan as PlanKey];
    const selectedTheme = themes.find((theme) => theme.id === themeId);
    const technology = technologyFor(plan.key, formData.get("technology"));
    const changed = themeId !== site.themeId || technology !== (site.technology ?? "nextjs") || plan.key !== (site.plan ?? "custom");
    if (!technology || !selectedTheme || (changed && !compatible(plan.key, selectedTheme, technology))) return { ok: false, message: "Select a compatible technology and design." };
    if (changed && (site.themeLocked || site.status === "published") && !formData.has("unlockTheme")) return { ok: false, message: "Approve migration before changing a finalized selection." };
    if (changed && status === "published") return { ok: false, message: "Move the site to draft before migrating." };
    if (themeId !== site.themeId && site.themeLocked && !formData.has("unlockTheme")) {
      return {
        ok: false,
        message: "This site's theme is finalized for the client. Check \"Allow changing finalized theme\" to override it.",
      };
    }
    if (
      selectedTheme &&
      themeId !== site.themeId &&
      plan.tier !== "custom" &&
      themeTierOf(selectedTheme) !== plan.tier
    ) {
      return {
        ok: false,
        message: `"${selectedTheme.name}" belongs to plan ${themeTierOf(selectedTheme)}. Choose a ${plan.tier} theme for ${plan.name}.`,
      };
    }
    const gateways = formData
      .getAll("storeGateways")
      .map((value) => String(value))
      .filter((value): value is PaymentGatewayKey =>
        paymentGatewayKeys.includes(value as PaymentGatewayKey),
      );
    const store = plan.onlineStore
      ? {
          enabled: formData.has("storeEnabled"),
          currency: (field(formData, "storeCurrency") || "USD").toUpperCase().slice(0, 3),
          gateways,
          checkoutNote: field(formData, "storeCheckoutNote"),
        }
      : site.store;
    const currentDomains = new Set(site.domains.map(normaliseDomain));
    const newDomains = domains.filter((domain) => !currentDomains.has(domain));
    if (newDomains.length > 0 && !plan.customDomains) {
      return { ok: false, message: `${plan.name} does not include a custom domain. Remove the new hostname or choose Growth/Pro.` };
    }

    const cta = siteCtaSchema.safeParse({
      enabled: formData.has("ctaEnabled"),
      eyebrow: field(formData, "ctaEyebrow"),
      title: field(formData, "ctaTitle"),
      body: field(formData, "ctaBody"),
      primaryLabel: field(formData, "ctaPrimaryLabel"),
      primaryHref: field(formData, "ctaPrimaryHref"),
      secondaryLabel: field(formData, "ctaSecondaryLabel"),
      secondaryHref: field(formData, "ctaSecondaryHref"),
      showSocial: formData.has("ctaShowSocial"),
    });
    if (!cta.success) {
      return { ok: false, message: cta.error.issues.map((issue) => `${issue.path.join(".") || "cta"}: ${issue.message}`).join(" · ") };
    }

    const publishedAt =
      status === "published" ? site.publishedAt ?? nowIso() : site.publishedAt;

    const next: Site = {
      ...site,
      clientName: field(formData, "clientName") || site.clientName,
      slug,
      status,
      plan: plan.key,
      themeId,
      technology,
      deployment: changed ? undefined : site.deployment,
      themeLocked: site.themeLocked,
      store,
      domains,
      cta: cta.data,
      logo: field(formData, "logo"),
      labels: Object.fromEntries(Object.keys(defaultLabels)
        .map(key => [key, field(formData, `label-${key}`)])
        .filter(([, value]) => value)),
      footerText: field(formData, "footerText"),
      hideCredit: formData.has("hideCredit"),
      seo: {
        googleVerification: field(formData, "googleVerification"),
        bingVerification: field(formData, "bingVerification"),
        title: field(formData, "seoTitle") || site.seo.title,
        description: field(formData, "seoDescription") || site.seo.description,
        ogImage: field(formData, "ogImage") || site.seo.ogImage,
      },
      notes: String(formData.get("notes") ?? ""),
      publishedAt,
    };

    if (status === "published" && site.status !== "published") {
      const issues = launchIssues(next,selectedTheme);
      if (issues.length) return {ok:false,message:"Review Deployment & Export before publishing. "+issues.join(" · ")};
      const preflight = preflightSite(next,selectedTheme);
      if (preflight.blockers.length) return {ok:false,message:"Publish checklist: "+preflight.blockers.map(issue=>issue.message).join(" · ")};
    }
    await applyDesign(site,next);
    if (status === "published" && site.status !== "published") await auditAdmin("site.published", "site", next.id, `Published site ${next.business.name}`);
    revalidatePath(`/admin/sites/${site.id}`);
    revalidatePath(`/sites/${site.slug}`);
    revalidatePath(`/sites/${slug}`);
    return { ok: true, message: "Site settings saved." };
  } catch (error) {
    return fail(error);
  }
}

/* Off-page SEO activity ---------------------------------------------------- */

function canTrackOffPage(site: Site): string | null {
  const plan = planFor(site);
  if (plan.offPageReport) return null;
  return `${plan.name} includes on-page reporting only. Change the plan to Growth or above to log off-page activity.`;
}

export async function addOffPageActivityAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertAdmin();
    const site = await getSite(field(formData, "siteId"));
    if (!site) return { ok: false, message: "Site not found." };
    const locked = canTrackOffPage(site);
    if (locked) return { ok: false, message: locked };

    const parsed = offPageActivitySchema.safeParse({
      id: newId("offpage"),
      type: field(formData, "type") || "other",
      title: field(formData, "title"),
      url: field(formData, "url"),
      status: field(formData, "status") || "planned",
      date: field(formData, "date"),
      notes: field(formData, "notes"),
    });
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues.map((issue) => `${issue.path.join(".") || "activity"}: ${issue.message}`).join(" · "),
      };
    }

    await updateSite(site.id, (current) => ({
      ...current,
      offPage: {
        ...(current.offPage ?? { activities: [] }),
        activities: [...(current.offPage?.activities ?? []), parsed.data],
      },
    }));
    revalidatePath(`/admin/sites/${site.id}`);
    revalidatePath(`/sites/${site.slug}`, "layout");
    return { ok: true, message: "Off-page activity added." };
  } catch (error) {
    return fail(error);
  }
}

export async function setOffPageStatusAction(formData: FormData): Promise<void> {
  await assertAdmin();
  const siteId = String(formData.get("siteId") ?? "");
  const activityId = String(formData.get("activityId") ?? "");
  const status = String(formData.get("status") ?? "") as OffPageStatus;
  const site = await getSite(siteId);
  if (!site) redirect("/admin/sites");
  if (!offPageStatuses.includes(status) || canTrackOffPage(site)) {
    redirect(`/admin/sites/${siteId}?tab=report`);
  }
  await updateSite(siteId, (current) => ({
    ...current,
    offPage: {
      ...(current.offPage ?? { activities: [] }),
      activities: (current.offPage?.activities ?? []).map((activity) =>
        activity.id === activityId ? { ...activity, status } : activity,
      ),
    },
  }));
  revalidatePath(`/admin/sites/${siteId}`);
  redirect(`/admin/sites/${siteId}?tab=report`);
}

export async function removeOffPageActivityAction(formData: FormData): Promise<void> {
  await assertAdmin();
  const siteId = String(formData.get("siteId") ?? "");
  const activityId = String(formData.get("activityId") ?? "");
  await updateSite(siteId, (current) => ({
    ...current,
    offPage: {
      ...(current.offPage ?? { activities: [] }),
      activities: (current.offPage?.activities ?? []).filter((activity) => activity.id !== activityId),
    },
  }));
  revalidatePath(`/admin/sites/${siteId}`);
  redirect(`/admin/sites/${siteId}?tab=report`);
}

function competitorDomainFromInput(value: string): string {
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    throw new Error("Enter a valid competitor website URL or domain.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Use a public HTTP or HTTPS competitor website without login details.");
  }

  const domain = normaliseDomain(url.hostname);
  const validDomain =
    /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(domain) &&
    !/\.(localhost|local|test|example|invalid|internal)$/.test(domain);
  if (!validDomain) {
    throw new Error("Enter a public competitor domain, such as example.com.");
  }
  return domain;
}

function mergeBacklinks(rows: CompetitorBacklink[]): CompetitorBacklink[] {
  const unique = new Map<string, CompetitorBacklink>();
  for (const row of rows) {
    const key = `${row.sourceUrl}\n${row.targetUrl}\n${row.anchor ?? ""}`.toLowerCase();
    if (!unique.has(key)) unique.set(key, row);
  }
  return [...unique.values()];
}

async function saveCompetitorResearch(siteId: string, research: CompetitorResearch): Promise<void> {
  const parsed = competitorResearchSchema.safeParse(research);
  if (!parsed.success) {
    throw new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join(" · "));
  }

  await updateSite(siteId, (current) => {
    const competitors = current.offPage?.competitors ?? [];
    const index = competitors.findIndex(
      (entry) => entry.domain === parsed.data.domain && entry.provider === parsed.data.provider,
    );
    if (index < 0 && competitors.length >= 20) {
      throw new Error("This site already has 20 competitor research records. Remove one before adding another.");
    }

    const next = [...competitors];
    if (index < 0) next.push(parsed.data);
    else next[index] = parsed.data;
    if (next.reduce((total, entry) => total + entry.backlinks.length, 0) > 20000) {
      throw new Error("A site can store at most 20,000 competitor backlink rows. Remove an older research record first.");
    }

    return {
      ...current,
      offPage: {
        ...(current.offPage ?? { activities: [] }),
        competitors: next,
      },
    };
  });
}

export async function fetchCompetitorBacklinksAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertAdmin();
    const site = await getSite(field(formData, "siteId"));
    if (!site) return { ok: false, message: "Site not found." };
    const locked = canTrackOffPage(site);
    if (locked) return { ok: false, message: locked };

    const domain = competitorDomainFromInput(field(formData, "competitorDomain"));
    if (site.domains.some((siteDomain) => normaliseDomain(siteDomain) === domain)) {
      return { ok: false, message: "Choose a different domain; this site cannot be used as its own competitor." };
    }

    const competitors = site.offPage?.competitors ?? [];
    const existing = competitors.find((entry) => entry.provider === "honeyb" && entry.domain === domain);
    const cursor = field(formData, "cursor");
    if (cursor && (!existing || existing.nextCursor !== cursor)) {
      return { ok: false, message: "This backlink page is out of date. Refresh the first page before continuing." };
    }
    if (cursor && (existing?.backlinks.length ?? 0) >= 10000) {
      return { ok: false, message: "This research record reached the 10,000-link storage limit." };
    }

    const otherBacklinkCount = competitors
      .filter((entry) => entry.domain !== domain || entry.provider !== "honeyb")
      .reduce((total, entry) => total + entry.backlinks.length, 0);
    const currentCount = cursor ? existing?.backlinks.length ?? 0 : 0;
    const available = Math.min(10000 - currentCount, 20000 - otherBacklinkCount - currentCount);
    if (available <= 0) {
      return { ok: false, message: "This site reached its competitor backlink storage limit. Remove an older research record first." };
    }

    const page = await fetchHoneybBacklinks(domain, cursor || undefined, Math.min(100, available));
    if (normaliseDomain(page.meta.target) !== domain || page.meta.targetType !== "domain") {
      return { ok: false, message: "Honeyb returned backlink data for a different target; nothing was saved." };
    }

    const incoming: CompetitorBacklink[] = page.data.map((backlink) => ({
      ...backlink,
      sourceTitle: null,
    }));
    const backlinks = mergeBacklinks(cursor && existing ? [...existing.backlinks, ...incoming] : incoming);
    if (backlinks.length > 10000) {
      return { ok: false, message: "The result exceeds the 10,000-link storage limit; this page was not saved." };
    }

    const research: CompetitorResearch = {
      id: existing?.id ?? newId("competitor"),
      domain,
      provider: "honeyb",
      checkedAt: page.meta.checkedAt,
      total: page.meta.total,
      nextCursor: page.meta.nextCursor,
      costMicroUsd: (cursor ? existing?.costMicroUsd ?? 0 : 0) + page.meta.costMicroUsd,
      backlinks,
    };
    await saveCompetitorResearch(site.id, research);
    revalidatePath(`/admin/sites/${site.id}`);
    revalidatePath("/client");

    const total = research.total === null ? "" : ` of ${research.total} indexed`;
    const charge = (page.meta.costMicroUsd / 1_000_000).toFixed(4);
    return {
      ok: true,
      message: `Loaded ${backlinks.length}${total} backlinks for ${domain}. This page cost $${charge}.`,
    };
  } catch (error) {
    return fail(error);
  }
}

export async function importCompetitorBacklinksCsvAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertAdmin();
    const site = await getSite(field(formData, "siteId"));
    if (!site) return { ok: false, message: "Site not found." };
    const locked = canTrackOffPage(site);
    if (locked) return { ok: false, message: locked };

    const domain = competitorDomainFromInput(field(formData, "competitorDomain"));
    if (site.domains.some((siteDomain) => normaliseDomain(siteDomain) === domain)) {
      return { ok: false, message: "Choose a different domain; this site cannot be used as its own competitor." };
    }

    const file = formData.get("csvFile");
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, message: "Choose a non-empty CSV file to import." };
    }
    if (!file.name.toLowerCase().endsWith(".csv")) {
      return { ok: false, message: "Choose a file with the .csv extension." };
    }
    if (file.size > 5_000_000) {
      return { ok: false, message: "CSV files must be 5 MB or smaller." };
    }

    const parsedCsv = parseBacklinkCsv(await file.text(), domain);
    const existing = site.offPage?.competitors?.find((entry) => entry.provider === "csv" && entry.domain === domain);
    const otherBacklinkCount = (site.offPage?.competitors ?? [])
      .filter((entry) => entry.domain !== domain || entry.provider !== "csv")
      .reduce((total, entry) => total + entry.backlinks.length, 0);
    if (otherBacklinkCount + parsedCsv.backlinks.length > 20000) {
      return { ok: false, message: "This import would exceed the site's 20,000 backlink storage limit. Remove an older research record first." };
    }
    const research: CompetitorResearch = {
      id: existing?.id ?? newId("competitor"),
      domain,
      provider: "csv",
      checkedAt: nowIso(),
      total: parsedCsv.backlinks.length,
      nextCursor: null,
      costMicroUsd: 0,
      backlinks: parsedCsv.backlinks,
    };
    await saveCompetitorResearch(site.id, research);
    revalidatePath(`/admin/sites/${site.id}`);
    revalidatePath("/client");

    const skipped = parsedCsv.skippedRows ? ` ${parsedCsv.skippedRows} invalid or duplicate rows were skipped.` : "";
    return {
      ok: true,
      message: `Imported ${research.backlinks.length} unique backlinks from ${parsedCsv.totalRows} CSV rows for ${domain}.${skipped}`,
    };
  } catch (error) {
    return fail(error);
  }
}

export async function removeCompetitorResearchAction(formData: FormData): Promise<void> {
  await assertAdmin();
  const siteId = field(formData, "siteId");
  const researchId = field(formData, "researchId");
  const site = await getSite(siteId);
  if (!site) redirect("/admin/sites");
  if (!site.offPage?.competitors?.some((entry) => entry.id === researchId)) {
    redirect(`/admin/sites/${siteId}?tab=report`);
  }

  await updateSite(siteId, (current) => ({
    ...current,
    offPage: {
      ...(current.offPage ?? { activities: [] }),
      competitors: (current.offPage?.competitors ?? []).filter((entry) => entry.id !== researchId),
    },
  }));
  revalidatePath(`/admin/sites/${siteId}`);
  revalidatePath("/client");
  redirect(`/admin/sites/${siteId}?tab=report`);
}

export async function saveBusinessAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertAdmin();
    const id = field(formData, "siteId");
    const site = await getSite(id);
    if (!site) return { ok: false, message: "Site not found." };

    const payload = JSON.parse(String(formData.get("business") ?? "{}")) as SiteBusiness;
    const parsed = siteBusinessSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "business"}: ${issue.message}`)
          .join(" · "),
      };
    }

    await updateSite(site.id, current => ({
      ...current, business: parsed.data,
      seo: current.seo.ogImage === current.business.primaryImage
        ? { ...current.seo, ogImage: parsed.data.primaryImage } : current.seo,
    }));
    revalidatePath(`/admin/sites/${site.id}`);
    revalidatePath(`/sites/${site.slug}`);
    return { ok: true, message: "Business details saved." };
  } catch (error) {
    return fail(error);
  }
}

export async function addPageAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let destination = "";
  try {
    await assertAdmin();
    const id = field(formData, "siteId");
    const site = await getSite(id);
    if (!site) return { ok: false, message: "Site not found." };

    const title = field(formData, "title");
    if (title.length < 2) return { ok: false, message: "Add a page title." };

    const plan = planFor(site);
    if (site.pages.length >= plan.maxPages) {
      return {
        ok: false,
        message: `${plan.name} allows up to ${plan.maxPages} pages. Remove a page or change the plan to add more.`,
      };
    }

    const requestedSlug = slugify(field(formData, "slug") || title);
    if (!requestedSlug) return { ok: false, message: "Add a valid page slug." };

    const slug = uniqueSlug(
      requestedSlug,
      site.pages.map((page) => page.slug),
    );

    const page = createPageDraft(title, slug, site.business);
    await updateSite(site.id, (current) => ({
      ...current,
      pages: [...current.pages, page],
    }));

    revalidatePath(`/admin/sites/${site.id}`);
    destination = `/admin/sites/${site.id}/pages/${page.id}`;
  } catch (error) {
    return fail(error);
  }
  redirect(destination);
}

export async function deletePageAction(formData: FormData): Promise<void> {
  await assertAdmin();
  const siteId = String(formData.get("siteId") ?? "");
  const pageId = String(formData.get("pageId") ?? "");
  const site = await getSite(siteId);
  if (!site) redirect("/admin/sites");

  const page = site.pages.find((entry) => entry.id === pageId);
  if (!page) redirect(`/admin/sites/${siteId}?tab=pages`);
  if (page.slug === "home") {
    throw new Error("The home page cannot be deleted.");
  }
  if (site.pages.length <= 1) {
    throw new Error("A site needs at least one page.");
  }

  await updateSite(siteId, (current) => ({
    ...current,
    pages: current.pages.filter((entry) => entry.id !== pageId),
  }));
  revalidatePath(`/admin/sites/${siteId}`);
  redirect(`/admin/sites/${siteId}?tab=pages`);
}

export async function savePageAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await assertAdmin();
    const siteId = field(formData, "siteId");
    const pageId = field(formData, "pageId");
    const site = await getSite(siteId);
    if (!site) return { ok: false, message: "Site not found." };
    const version = field(formData, "version");
    if (version && version !== site.updatedAt) {
      return { ok: false, message: "This site changed since you opened the editor (saved elsewhere). Reload the page before saving to avoid overwriting newer work." };
    }

    const current = site.pages.find((entry) => entry.id === pageId);
    if (!current) return { ok: false, message: "Page not found." };

    const payload = JSON.parse(String(formData.get("page") ?? "{}")) as SitePage;
    payload.id = current.id;

    if (current.slug === "home" && payload.slug !== "home") {
      return { ok: false, message: "The home page slug must stay as \"home\"." };
    }

    const parsed = pageSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "page"}: ${issue.message}`)
          .join(" · "),
      };
    }

    const duplicate = site.pages.find(
      (entry) => entry.id !== pageId && entry.slug === parsed.data.slug,
    );
    if (duplicate) {
      return { ok: false, message: `Another page already uses "${parsed.data.slug}".` };
    }

    await updateSite(siteId, (entry) => ({
      ...entry,
      pages: entry.pages.map((page) => (page.id === pageId ? parsed.data : page)),
    }));

    revalidatePath(`/admin/sites/${siteId}/pages/${pageId}`);
    revalidatePath(`/admin/sites/${siteId}`);
    revalidatePath(`/sites/${site.slug}`);
    return { ok: true, message: "Page saved." };
  } catch (error) {
    return fail(error);
  }
}

async function duplicateSiteRecord(site: Site): Promise<Site> {
  const sites = await readSites();
  const slug = uniqueSlug(`${site.slug}-copy`, sites.map((entry) => entry.slug));
  const stamp = nowIso();
  const copy: Site = {
    ...structuredClone(site),
    deployment: undefined, exports: undefined, themeLocked: false,
    id: newId("site"),
    slug,
    clientName: `${site.clientName} (copy)`,
    isDemo: false,
    status: "draft",
    domains: [],
    publishedAt: null,
    createdAt: stamp,
    updatedAt: stamp,
    notes: `${site.notes}\n\nDuplicated from ${site.slug}. Update domains before publishing.`,
  };
  await upsertSite(copy);
  await auditAdmin("site.duplicated", "site", copy.id, `Duplicated site ${site.business.name} to ${copy.slug}`);
  return copy;
}

export async function duplicateSiteAction(formData: FormData): Promise<void> {
  await assertAdmin();
  const id = String(formData.get("siteId") ?? "");
  const site = await getSite(id);
  if (!site) redirect("/admin/sites");
  const copy = await duplicateSiteRecord(site);
  revalidatePath("/admin/sites");
  redirect(`/admin/sites/${copy.id}`);
}

export async function bulkSitesAction(formData: FormData): Promise<void> {
  await assertAdmin();
  const ids = formData.getAll("ids").flatMap((v) => String(v).split(",")).map((v) => v.trim()).filter(Boolean);
  const op = String(formData.get("op") ?? "");
  if (!ids.length || (op !== "archive" && op !== "duplicate")) return;
  for (const id of ids) {
    const site = await getSite(id);
    if (!site) continue;
    if (op === "archive") {
      await updateSite(id, (current) => ({ ...current, status: "archived" as const }));
      await auditAdmin("site.archived", "site", id, `Bulk-archived site ${site.business.name}`);
    } else {
      await duplicateSiteRecord(site);
    }
  }
  revalidatePath("/admin/sites");
  revalidatePath("/admin");
}

export async function restoreVersionAction(formData: FormData): Promise<void> {
  await assertAdmin();
  const entityType = field(formData, "entityType") === "theme" ? "theme" : "site";
  const entityId = field(formData, "entityId");
  const versionId = field(formData, "versionId");
  const back = entityType === "site" ? `/admin/sites/${entityId}?tab=history&` : `/admin/themes/${entityId}?`;
  const version = await getVersion(entityType, entityId, versionId);
  if (!version) redirect(`${back}historyError=${encodeURIComponent("Version not found.")}`);
  const parsed = parseSnapshot(entityType, version.snapshot);
  if (!parsed.ok) redirect(`${back}historyError=${encodeURIComponent(`Legacy snapshot cannot be restored under the current schema: ${parsed.error}`)}`);
  if (entityType === "site") {
    const current = await getSite(entityId);
    if (!current) redirect("/admin/sites");
    await appendVersion("site", current, { type: "admin", id: "master-admin" }, "pre-restore", "Snapshot before restore");
    await updateSite(entityId, () => structuredClone(parsed.data) as Site);
    await auditAdmin("site.restored", "site", entityId, `Restored site version from ${version.createdAt}`);
    revalidatePath(`/admin/sites/${entityId}`);
    redirect(`/admin/sites/${entityId}?tab=history`);
  }
  const current = await getTheme(entityId);
  if (!current) redirect("/admin/themes");
  await appendVersion("theme", current, { type: "admin", id: "master-admin" }, "pre-restore", "Snapshot before restore");
  await upsertTheme(structuredClone(parsed.data) as Theme);
  await auditAdmin("theme.restored", "theme", entityId, `Restored theme version from ${version.createdAt}`);
  revalidatePath(`/admin/themes/${entityId}`);
  redirect(`/admin/themes/${entityId}`);
}

export async function deleteSiteAction(formData: FormData): Promise<void> {
  await assertAdmin();
  const id = String(formData.get("siteId") ?? "");
  const assignedClients = await clientsForSite(id);
  if (assignedClients.length > 0) {
    redirect("/admin/sites?error=assigned-client");
  }
  await deleteSite(id);
  await auditAdmin("site.deleted", "site", id, `Deleted site ${id}`);
  revalidatePath("/admin/sites");
  redirect("/admin/sites");
}

/* Themes ------------------------------------------------------------------ */

export async function createThemeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let destination = "";
  try {
    await assertAdmin();
    const name = field(formData, "name");
    if (name.length < 2) return { ok: false, message: "Add a theme name." };
    const description = field(formData, "description");
    if (description.length < 10) {
      return { ok: false, message: "Add a short description (at least 10 characters)." };
    }

    const presetId = field(formData, "presetId");
    const preset = presetId ? await getTheme(presetId) : undefined;
    const requestedTier = field(formData, "tier") || "1.0";
    if (!themeTierKeys.includes(requestedTier as ThemeTier)) {
      return { ok: false, message: "Choose a valid theme package tier." };
    }
    const theme = createBlankTheme(name, description, preset, requestedTier as ThemeTier);
    const tech = formData.get("technology");
    if (tech !== "nextjs" && tech !== "wordpress-acf" || requestedTier === "1.0" && tech !== "nextjs") return { ok: false, message: "Basic uses Next.js. Choose a compatible technology." };
    const industry=field(formData,"industry");
    if(industry && !Object.hasOwn(layouts,industry)) return {ok:false,message:"Select a supported industry."};
    if(industry) theme.industry=industry as Industry;
    theme.technology = tech;
    theme.id = await uniqueThemeId(name);
    await upsertTheme(theme);
    await auditAdmin("theme.created", "theme", theme.id, `Created theme ${theme.name}`);
    revalidatePath("/admin/themes");
    destination = `/admin/themes/${theme.id}`;
  } catch (error) {
    return fail(error);
  }
  redirect(destination);
}

export async function saveThemeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await assertAdmin();
    const id = field(formData, "themeId");
    const theme = await getTheme(id);
    if (!theme) return { ok: false, message: "Theme not found." };

    const payload = JSON.parse(String(formData.get("theme") ?? "{}")) as Theme;
    payload.id = theme.id;
    payload.builtIn = theme.builtIn;
    payload.createdAt = theme.createdAt;
    payload.updatedAt = nowIso();

    const parsed = themeSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "theme"}: ${issue.message}`)
          .join(" · "),
      };
    }

    const design = parsed.data;
    if (themeTierOf(design) === "1.0" && design.technology === "wordpress-acf") return { ok: false, message: "Basic uses Next.js." };
    if ((themeTierOf(design) !== themeTierOf(theme) || (design.technology ?? "nextjs") !== (theme.technology ?? "nextjs")) &&
        (await readSites()).some(s => s.themeId === id)) return { ok: false, message: "Duplicate an assigned design before changing its tier or technology." };
    await upsertTheme(parsed.data);
    await auditAdmin("theme.updated", "theme", theme.id, `Updated theme ${theme.name}`);
    revalidatePath(`/admin/themes/${theme.id}`);
    revalidatePath("/admin/themes");
    return { ok: true, message: "Theme saved. Every site using it updates immediately." };
  } catch (error) {
    return fail(error);
  }
}

export async function duplicateThemeAction(formData: FormData): Promise<void> {
  await assertAdmin();
  const id = String(formData.get("themeId") ?? "");
  const theme = await getTheme(id);
  if (!theme) redirect("/admin/themes");

  const themes = await readThemes();
  const copy = createBlankTheme(`${theme.name} copy`, theme.description, theme);
  copy.id = uniqueSlug(copy.id, themes.map((entry) => entry.id));
  copy.builtIn = false;
  await upsertTheme(copy);
  await auditAdmin("theme.duplicated", "theme", copy.id, `Duplicated theme ${theme.name} to ${copy.id}`);
  revalidatePath("/admin/themes");
  redirect(`/admin/themes/${copy.id}`);
}

export async function deleteThemeAction(formData: FormData): Promise<void> {
  await assertAdmin();
  const id = String(formData.get("themeId") ?? "");
  await deleteTheme(id);
  await auditAdmin("theme.deleted", "theme", id, `Deleted theme ${id}`);
  revalidatePath("/admin/themes");
  redirect("/admin/themes");
}

/* Media ------------------------------------------------------------------- */

const ALLOWED_UPLOADS: Record<string, string> = {
  "image/webp": "webp",
  "image/avif": "avif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/svg+xml": "svg",
};

export async function uploadMediaAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await assertAdmin();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, message: "Choose an image to upload." };
    }
    if (file.size > 8 * 1024 * 1024) {
      return { ok: false, message: "Images must be 8 MB or smaller." };
    }
    const extension = ALLOWED_UPLOADS[file.type];
    if (!extension) {
      return { ok: false, message: "Use a WebP, AVIF, JPEG, PNG or SVG image." };
    }

    const base = slugify(file.name.replace(/\.[a-z0-9]+$/i, "")) || "image";
    const filename = `${base}-${Date.now().toString(36)}.${extension}`;
    const directory = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(path.join(directory, filename), Buffer.from(await file.arrayBuffer()));

    revalidatePath("/admin/media");
    return { ok: true, message: `/uploads/${filename}` };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteMediaAction(formData: FormData): Promise<void> {
  await assertAdmin();
  const source = String(formData.get("src") ?? "");
  if (!source.startsWith("/uploads/")) {
    throw new Error("Only uploaded files can be deleted from the media library.");
  }
  const filename = path.basename(source);
  if (!filename || filename !== source.replace("/uploads/", "")) {
    throw new Error("Invalid file name.");
  }
  await fs.unlink(path.join(process.cwd(), "public", "uploads", filename)).catch(() => undefined);
  revalidatePath("/admin/media");
}

export async function addWordPressCollection() {
  await assertAdmin();
  const existing = await readThemes();
  for (const tier of ["2.0","3.0"] as const) {
    const store = tier==="3.0";
    const theme = createBlankTheme(store ? "Harbor Goods" : "Studio Slate",
      store ? "WordPress retail design with WooCommerce support." : "WordPress editorial pages with ACF section editing.",undefined,tier);
    theme.id = store ? "wp-harbor-goods" : "wp-studio-slate";
    if (existing.some(t=>t.id===theme.id)) continue;
    theme.technology="wordpress-acf";
    theme.industry=store?"shops":"services";
    theme.tokens={...theme.tokens,background:store?"#fffaf2":"#f5f7fb",accent:store?"#903412":"#194b71",
      ink:store?"#362718":"#102940",radius:store?"16px":"4px",heroStyle:store?"full":"split"};
    await upsertTheme(theme);
  }
  revalidatePath("/admin/themes");
}

export async function arrangePage(data: FormData) {
  await assertAdmin();
  const id = field(data,"siteId");
  await updateSite(id,site => {
    const pages = site.pages;
    const index = pages.findIndex(p => p.id===field(data,"pageId"));
    const action = field(data,"operation");
    if (index < 0 || !["copy","up","down"].includes(action)) throw Error("Page unavailable.");
    if (action==="copy") {
      if (pages.length >= planFor(site).maxPages) throw Error("Page limit reached.");
      const copy = structuredClone(pages[index]);
      copy.id = newId("page");
      copy.slug = uniqueSlug(copy.slug.slice(0,42)+"-copy",pages.map(p=>p.slug));
      copy.title = copy.title.slice(0,45)+" copy";
      copy.showInNav=false;
      copy.seo = {...copy.seo,canonical:"",noIndex:true};
      copy.sections.forEach(s=>s.id=newId("section"));
      pages.splice(index+1,0,copy);
    } else {
      const to = index+(action==="up"?-1:1);
      if (to>=0 && to<pages.length) pages.splice(to,0,...pages.splice(index,1));
    }
    return site;
  });
  revalidatePath("/admin/sites/"+id);
}

export async function applyIndustryLayout(data:FormData) {
  await assertAdmin();
  const id=field(data,"siteId");
  const key=field(data,"layout") as Industry;
  if (!Object.hasOwn(layouts,key)) throw Error("Choose an industry layout.");
  await updateSite(id,site=>{
    if(site.status!=="draft" || site.updatedAt!==field(data,"version")) throw Error("Refresh the draft before reordering.");
    orderHome(site,key);
    return site;
  });
  revalidatePath("/admin/sites/"+id);
}
