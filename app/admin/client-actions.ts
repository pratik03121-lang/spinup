"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdmin } from "@/lib/admin/auth";
import { hashPassword } from "@/lib/auth/password";
import { clientSessionConfigured } from "@/lib/client/auth";
import { sendClientWelcomeEmail } from "@/lib/client/email";
import {
  createClientAccount,
  deleteClientAccount,
  getClientAccount,
  updateClientAccount,
} from "@/lib/client/store";
import type { ClientAccount } from "@/lib/client/types";
import { SITE_URL } from "@/lib/site";
import { getEmployeeAccount } from "@/lib/employee/store";
import { launchIssues } from "@/lib/export/content";
import { preflightSite } from "@/lib/sites/preflight";
import { recordAudit } from "@/lib/sites/audit-log";

function auditAdmin(action: string, entityType: string, entityId: string, summary: string) {
  return recordAudit({ actorType: "admin", actorId: "master-admin", action, entityType, entityId, summary });
}
import { finalizeAccount } from "@/lib/client/store";
import { compatible, technologyFor, planKeys, plans, themeTierOf } from "@/lib/sites/plans";
import type { PlanKey } from "@/lib/sites/types";
import { getSite, getTheme, updateSite } from "@/lib/sites/store";
import type { ActionState } from "./actions";

function field(data: FormData, name: string): string {
  return String(data.get(name) ?? "").trim();
}

function normaliseEmail(value: string): string {
  return value.trim().toLowerCase();
}

function validEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function fail(error: unknown): ActionState {
  return { ok: false, message: error instanceof Error ? error.message : "Something went wrong." };
}

function loginUrl(): string {
  return `${SITE_URL}/client/login`;
}

async function newTemporaryPassword(): Promise<{ password: string; hash: string }> {
  const password = randomBytes(24).toString("base64url");
  return { password, hash: await hashPassword(password) };
}

function invalidateAdminClientPages(id?: string) {
  revalidatePath("/admin/clients");
  if (id) revalidatePath(`/admin/clients/${id}`);
}

export async function createClientAction(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  try {
    await assertAdmin();
    if (!clientSessionConfigured()) {
      return { ok: false, message: "Set CLIENT_SESSION_SECRET before creating client logins." };
    }
    const email = normaliseEmail(field(data, "email"));
    const password = String(data.get("password") ?? "");
    const site = await getSite(field(data, "siteId"));
    if (!validEmail(email)) return { ok: false, message: "Enter a valid client email address." };
    if (!site) return { ok: false, message: "Choose an existing site for this client." };
    if (password.length < 12 || password.length > 128) {
      return { ok: false, message: "Client passwords must be between 12 and 128 characters." };
    }

    const requestedPlan = (field(data, "plan") || site.plan || "starter") as PlanKey;
    if (!planKeys.includes(requestedPlan)) {
      return { ok: false, message: "Choose a valid package plan." };
    }
    const plan = plans[requestedPlan];
    const requestedThemeId = field(data, "themeId") || site.themeId;
    if (!data.get("themeId")) return { ok:false, message:"Choose a theme for this client." };
    if ((plan.key === "growth" || plan.key === "pro") && data.get("confirmation") !== requestedThemeId) {
      return {ok:false,message:"Confirm the package, technology and selected design."};
    }
    const selectedTheme = await getTheme(requestedThemeId);
    if (!selectedTheme) {
      return { ok: false, message: "Choose a valid theme for this client." };
    }
    const technology = technologyFor(plan.key, data.get("technology"));
    if (!technology || !compatible(plan.key, selectedTheme, technology)) {
      return { ok: false, message: "Select a technology and a compatible active theme." };
    }
    if (plan.tier !== "custom" && themeTierOf(selectedTheme) !== plan.tier) {
      return {
        ok: false,
        message: `"${selectedTheme.name}" is a ${themeTierOf(selectedTheme)} theme. Select a ${plan.tier} theme for ${plan.name}.`,
      };
    }

    const employeeId = field(data, "employeeId") || null;
    if (employeeId && !(await getEmployeeAccount(employeeId))?.isActive) return {ok:false, message:"Select an active employee."};
    const manual = data.get("delivery") === "manual";
    const hash = await hashPassword(password);
    const now = new Date().toISOString();
    const account: ClientAccount = {
      id: `client_${randomUUID()}`,
      email,
      passwordHash: hash,
      siteId: site.id,
      employeeId,
      selectedTechnology: technology,
      selectedPlan: plan.key,
      selectedThemeId: selectedTheme.id,
      isActive: manual,
      sessionVersion: randomUUID(),
      credentialsSentAt: null,
      welcomeCompletedAt: null,
      launchStage: site.status === "published" ? "live" : "setup",
      launchSubmittedAt: null,
      launchStartedAt: null,
      launchCompletedAt: site.status === "published" ? site.publishedAt : null,
      launchSubmission: null,
      addonRequests: [],
      createdAt: now,
      updatedAt: now,
    };
    const saved = await finalizeAccount(account, site, false);
    await auditAdmin("client.created", "client", saved.id, `Created client account for ${site.business.name}`);
    revalidatePath(`/admin/sites/${site.id}`);
    revalidatePath(`/sites/${site.slug}`, "layout");
    if (manual) {
      invalidateAdminClientPages(saved.id);
      return { ok: true, message: `Client login active for ${site.business.name}. Theme "${selectedTheme.name}" (${plan.name}) is now finalized for this client. Share the email and password privately.` };
    }

    try {
      await sendClientWelcomeEmail({
        email: saved.email,
        siteName: site.business.name,
        password,
      });
    } catch (error) {
      return {
        ok: false,
        message: `Client account saved as pending and remains inactive because the setup email failed. ${error instanceof Error ? error.message : "Check SMTP settings, then use Send / reset login details to email a new password."}`,
      };
    }

    await updateClientAccount(saved.id, (current) => ({
      ...current,
      isActive: true,
      credentialsSentAt: new Date().toISOString(),
    }));
    invalidateAdminClientPages(saved.id);
    return {
      ok: true,
      message: `Client login created for ${site.business.name}. Username: ${saved.email}. Login URL: ${loginUrl()}. Login details sent by email.`,
    };
  } catch (error) {
    return fail(error);
  }
}

export async function updateClientAction(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  try {
    await assertAdmin();
    const id = field(data, "clientId");
    const email = normaliseEmail(field(data, "email"));
    const site = await getSite(field(data, "siteId"));
    const account = await getClientAccount(id);
    if (!account) return { ok: false, message: "Client account not found." };
    if (!validEmail(email)) return { ok: false, message: "Enter a valid client email address." };
    if (!site) return { ok: false, message: "Choose an existing site for this client." };

    if (email === account.email) {
      await updateClientAccount(id, (current) => ({
        ...current,
        siteId: site.id, selectedPlan: site.plan, selectedTechnology: site.technology ?? "nextjs", selectedThemeId: site.themeId,
        ...(current.siteId !== site.id ? {
          launchStage: site.status === "published" ? "live" as const : "setup" as const,
          launchSubmittedAt: null,
          launchStartedAt: null,
          launchCompletedAt: site.status === "published" ? site.publishedAt : null,
          launchSubmission: null,
          addonRequests: [],
        } : {}),
        sessionVersion: current.siteId === site.id ? current.sessionVersion : randomUUID(),
      }));
      invalidateAdminClientPages(id);
      await auditAdmin("client.updated", "client", id, "Updated client account details");
      return { ok: true, message: "Client details saved." };
    }
    if (!clientSessionConfigured()) {
      return { ok: false, message: "Set CLIENT_SESSION_SECRET before changing a client's login email." };
    }

    const { password, hash } = await newTemporaryPassword();
    const pending = await updateClientAccount(id, (current) => ({
      ...current,
      email,
      siteId: site.id, selectedPlan: site.plan, selectedTechnology: site.technology ?? "nextjs", selectedThemeId: site.themeId,
      ...(current.siteId !== site.id ? {
        launchStage: site.status === "published" ? "live" as const : "setup" as const,
        launchSubmittedAt: null,
        launchStartedAt: null,
        launchCompletedAt: site.status === "published" ? site.publishedAt : null,
        launchSubmission: null,
        addonRequests: [],
      } : {}),
      passwordHash: hash,
      sessionVersion: randomUUID(),
      credentialsSentAt: null,
      isActive: false,
    }));

    try {
      await sendClientWelcomeEmail({
        email: pending.email,
        siteName: site.business.name,
        password,
      });
    } catch (error) {
      invalidateAdminClientPages(id);
      return {
        ok: false,
        message: `Email and site were updated, but the account is inactive because the new login details could not be sent. ${error instanceof Error ? error.message : "Fix SMTP settings and use Send login details."}`,
      };
    }

    await updateClientAccount(id, (current) => ({
      ...current,
      isActive: account.credentialsSentAt === null || account.isActive,
      credentialsSentAt: new Date().toISOString(),
    }));
    invalidateAdminClientPages(id);
    await auditAdmin("client.updated", "client", id, "Updated client login details and resent credentials");
    return { ok: true, message: `Client details saved and new login details sent to ${email}.` };
  } catch (error) {
    return fail(error);
  }
}

export async function toggleClientStatusAction(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  try {
    await assertAdmin();
    const id = field(data, "clientId");
    const account = await getClientAccount(id);
    if (!account) return { ok: false, message: "Client account not found." };
    const intent = field(data, "intent");
    const expected = account.isActive ? "disable" : account.credentialsSentAt ? "enable" : "manual";
    if (intent !== expected) {
      return { ok: false, message: "Reload the account to confirm its current access status." };
    }
    if (!account.isActive && !clientSessionConfigured()) {
      return { ok: false, message: "Set CLIENT_SESSION_SECRET before activating client logins." };
    }
    await updateClientAccount(id, (current) => {
      if (current.sessionVersion !== account.sessionVersion || current.isActive !== account.isActive) {
        throw new Error("Client access changed. Reload the account and try again.");
      }
      return { ...current, isActive: intent !== "disable", sessionVersion: randomUUID() };
    });
    invalidateAdminClientPages(id);
    await auditAdmin("client.access_toggled", "client", id, account.isActive ? "Deactivated client access" : "Activated client access");
    return { ok: true, message: account.isActive ? "Client access deactivated." : "Client access activated." };
  } catch (error) {
    return fail(error);
  }
}

export async function sendClientCredentialsAction(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  try {
    await assertAdmin();
    const id = field(data, "clientId");
    const account = await getClientAccount(id);
    if (!account) return { ok: false, message: "Client account not found." };
    if (!clientSessionConfigured()) {
      return { ok: false, message: "Set CLIENT_SESSION_SECRET before sending client login details." };
    }
    const site = await getSite(account.siteId);
    if (!site) return { ok: false, message: "The assigned site no longer exists. Assign an existing site first." };
    const { password, hash } = await newTemporaryPassword();

    await sendClientWelcomeEmail({
      email: account.email,
      siteName: site.business.name,
      password,
    });

    await updateClientAccount(id, (current) => {
      if (current.email !== account.email || current.siteId !== account.siteId) {
        throw new Error("Client details changed while sending the email. Review the account and try again.");
      }
      return {
        ...current,
        passwordHash: hash,
        sessionVersion: randomUUID(),
        isActive: current.credentialsSentAt === null ? true : current.isActive,
        credentialsSentAt: new Date().toISOString(),
      };
    });
    invalidateAdminClientPages(id);
    return { ok: true, message: `New login details sent to ${account.email}.` };
  } catch (error) {
    return fail(error);
  }
}

export async function startClientLaunchAction(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  try {
    await assertAdmin();
    const id = field(data, "clientId");
    const account = await getClientAccount(id);
    if (!account) return { ok: false, message: "Client account not found." };
    if (account.launchStage !== "submitted" || !account.launchSubmission) {
      return { ok: false, message: "The client has not submitted launch content for review." };
    }

    await updateClientAccount(id, (current) => {
      if (current.launchStage !== "submitted" || !current.launchSubmission) {
        throw new Error("The client launch request changed. Reload the page and review it again.");
      }
      return {
        ...current,
        launchStage: "in_progress",
        launchStartedAt: new Date().toISOString(),
      };
    });
    invalidateAdminClientPages(id);
    revalidatePath(`/admin/sites/${account.siteId}`);
    revalidatePath("/client");
    return { ok: true, message: "Client site build started." };
  } catch (error) {
    return fail(error);
  }
}

export async function publishClientLaunchAction(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  try {
    await assertAdmin();
    const id = field(data, "clientId");
    const account = await getClientAccount(id);
    if (!account) return { ok: false, message: "Client account not found." };
    if (account.launchStage !== "in_progress" || !account.launchSubmission) {
      return { ok: false, message: "Start the client site build before publishing." };
    }
    const site = await getSite(account.siteId);
    if (!site) return { ok: false, message: "The assigned site no longer exists." };
    if (site.status === "archived") {
      return { ok: false, message: "Unarchive this site in Settings before publishing the client launch." };
    }
    if (!site.pages.some((page) => page.slug === "home")) {
      return { ok: false, message: "The site needs a home page before it can be published." };
    }

    const submittedSections = new Map(
      account.launchSubmission.sections.map((section) => [section.sectionId, section]),
    );
    const publishedAt = new Date().toISOString();
    const draft = data.has("stageDraft");
    if (draft && site.status !== "draft") return {ok:false,message:"Only draft sites can receive staged changes."};
    const theme = await getTheme(site.themeId);
    if (!theme) return {ok:false,message:"Missing site theme."};
    const publishedSite = await updateSite(site.id, (current) => {
      if(current.updatedAt!==site.updatedAt) throw Error("The site changed. Refresh before continuing.");
      const next: typeof current = {
      ...current,
      status: draft ? "draft" : "published",
      publishedAt: draft ? current.publishedAt : current.publishedAt ?? publishedAt,
      pages: current.pages.map((page) => page.slug !== "home" ? page : {
        ...page,
        sections: page.sections.map((section) => {
          const submitted = submittedSections.get(section.id);
          if (!submitted) return section;
          const body = submitted.body.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
          const next = {
            ...section,
            title: submitted.title || section.title,
            body: body.length > 0 ? body : section.body,
            primaryLabel: submitted.primaryLabel || section.primaryLabel,
            secondaryLabel: submitted.secondaryLabel || section.secondaryLabel,
          };
          if (!submitted.image) return next;
          if (section.type === "gallery") {
            const items = section.items ?? [];
            return items.some((image) => image.src === submitted.image)
              ? { ...next, items }
              : {
                ...next,
                items: [...items, {
                  id: `client_${randomUUID()}`,
                  src: submitted.image,
                  alt: submitted.imageAlt || `${current.business.name} gallery image`,
                  caption: "",
                }],
              };
          }
          return {
            ...next,
            image: submitted.image,
            imageAlt: submitted.imageAlt || section.imageAlt,
          };
        }),
      }),
      };
      if (!draft) {
        const issues = launchIssues(next,theme);
        if (issues.length) throw Error("Stage edits and review Deployment & Export. "+issues.join(" · "));
        const preflight = preflightSite(next,theme);
        if (preflight.blockers.length) throw Error("Publish checklist: "+preflight.blockers.map(issue=>issue.message).join(" · "));
      }
      return next;
    });
    if (draft) {
      revalidatePath("/admin/sites/"+site.id);
      return {ok:true,message:"Content staged. Review the draft before approving source."};
    }

    await updateClientAccount(id, (current) => {
      if (current.launchStage !== "in_progress" || !current.launchSubmission) {
        throw new Error("The client launch request changed while publishing. Review the site status and try again.");
      }
      return {
        ...current,
        launchStage: "live",
        launchCompletedAt: new Date().toISOString(),
      };
    });
    revalidatePath(`/admin/sites/${site.id}`);
    revalidatePath(`/sites/${publishedSite.slug}`);
    revalidatePath("/client");
    invalidateAdminClientPages(id);
    await auditAdmin("client.launched_live", "client", id, `Client site ${publishedSite.slug} went live`);
    return { ok: true, message: "Reviewed client content is live and the SEO report is now available." };
  } catch (error) {
    return fail(error);
  }
}

export async function updateClientAddonRequestAction(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  try {
    await assertAdmin();
    const clientId = field(data, "clientId");
    const requestId = field(data, "requestId");
    const status = field(data, "status");
    if (!["requested", "in_progress", "complete", "approved", "rejected"].includes(status)) {
      return { ok: false, message: "Choose a valid add-on request status." };
    }
    const account = await getClientAccount(clientId);
    if (!account) return { ok: false, message: "Client account not found." };
    const request = account.addonRequests.find((item) => item.id === requestId);
    if (!request) {
      return { ok: false, message: "Add-on request not found." };
    }
    const allowed = request.addon === "website-assistant"
      ? ["requested", "in_progress", "approved", "rejected"]
      : ["requested", "in_progress", "complete"];
    if (!allowed.includes(status)) return { ok: false, message: "This status is unavailable for the add-on." };
    await updateClientAccount(clientId, (current) => ({
      ...current,
      addonRequests: current.addonRequests.map((request) =>
        request.id === requestId ? { ...request, status: status as typeof request.status } : request,
      ),
    }));
    invalidateAdminClientPages(clientId);
    revalidatePath(`/admin/sites/${account.siteId}`);
    revalidatePath("/client");
    await auditAdmin("addon.reviewed", "addon_request", requestId, `Updated add-on request to ${status}`);
    return { ok: true, message: "Add-on request status saved." };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteClientAction(data: FormData): Promise<void> {
  await assertAdmin();
  const id = field(data, "clientId");
  await deleteClientAccount(id);
  await auditAdmin("client.deleted", "client", id, `Deleted client account ${id}`);
  invalidateAdminClientPages(id);
  redirect("/admin/clients");
}
