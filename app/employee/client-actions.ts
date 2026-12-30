"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { hashPassword } from "@/lib/auth/password";
import { clientSessionConfigured } from "@/lib/client/auth";
import {
  createEmployeeClientAccount,
  readClientAccounts,
  updateClientAccount,
} from "@/lib/client/store";
import type { ClientAccount } from "@/lib/client/types";
import { sendClientWelcomeEmail } from "@/lib/client/email";
import { requireEmployee } from "@/lib/employee/auth";
import { getEmployeeAccount } from "@/lib/employee/store";
import { assertEmployeePermission } from "@/lib/employee/permissions";
import type { EmployeeActionState } from "@/lib/employee/types";
import { finalizeAccount } from "@/lib/client/store";
import { compatible, technologyFor, planKeys, plans, themeTierOf } from "@/lib/sites/plans";
import type { PlanKey } from "@/lib/sites/types";
import { getSite, getTheme, updateSite } from "@/lib/sites/store";

function validEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function createEmployeeClientAction(
  _previous: EmployeeActionState,
  data: FormData,
): Promise<EmployeeActionState> {
  const employee = await requireEmployee();
  const employeeAccount = await getEmployeeAccount(employee.id);
  if (!employeeAccount) return { ok: false, message: "Employee account not found. Sign in again." };
  try { assertEmployeePermission(employeeAccount, "canCreateClients"); }
  catch (error) { return { ok: false, message: error instanceof Error ? error.message : "Not permitted." }; }
  if (!clientSessionConfigured()) {
    return { ok: false, message: "Client sign-in is unavailable. Contact the Master Admin to configure it." };
  }
  const email = String(data.get("email") ?? "").trim().toLowerCase();
  const password = String(data.get("password") ?? "");
  const siteId = String(data.get("siteId") ?? "");
  if (!validEmail(email)) return { ok: false, message: "Enter a valid client email address." };
  if (password.length < 12 || password.length > 128) {
    return { ok: false, message: "Client passwords must be between 12 and 128 characters." };
  }

  try {
    const [site, accounts] = await Promise.all([getSite(siteId), readClientAccounts()]);
    if (!site || site.isDemo || site.status === "archived") {
      return { ok: false, message: "Choose an active, non-demo site prepared by the Master Admin." };
    }
    if (accounts.some((account) => account.siteId === site.id)) {
      return { ok: false, message: "This site is already assigned. Ask the Master Admin to prepare an unassigned site." };
    }

    const requestedPlan = (String(data.get("plan") ?? "").trim() || site.plan || "starter") as PlanKey;
    if (!planKeys.includes(requestedPlan)) {
      return { ok: false, message: "Choose a valid package plan." };
    }
    const plan = plans[requestedPlan];
    const requestedThemeId = String(data.get("themeId") ?? "").trim() || site.themeId;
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

    const manual = data.get("delivery") === "manual";
    const now = new Date().toISOString();
    const account: ClientAccount = {
      id: `client_${randomUUID()}`,
      email,
      passwordHash: await hashPassword(password),
      siteId: site.id,
      employeeId: employee.id,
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
    const saved = await finalizeAccount(account, site, true);
    revalidatePath(`/admin/sites/${site.id}`);
    revalidatePath(`/sites/${site.slug}`, "layout");

    if (!manual) {
      try {
        await sendClientWelcomeEmail({ email: saved.email, siteName: site.business.name, password });
      } catch (error) {
        return {
          ok: false,
          message: `Client account is saved but remains inactive because the setup email failed. ${error instanceof Error ? error.message : "Check SMTP settings and retry with manual delivery."}`,
        };
      }
      await updateClientAccount(saved.id, (current) => ({
        ...current,
        isActive: true,
        credentialsSentAt: new Date().toISOString(),
      }));
    }

    revalidatePath("/employee/clients");
    revalidatePath("/employee");
    revalidatePath("/admin/clients");
    revalidatePath("/admin/employees");
    return {
      ok: true,
      message: manual
        ? `Client login created for ${site.business.name} with finalized theme "${selectedTheme.name}" (${plan.name}). Share the password privately.`
        : `Client login created for ${site.business.name} with finalized theme "${selectedTheme.name}" (${plan.name}). Login details were emailed to ${saved.email}.`,
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Client account could not be created.",
    };
  }
}
