"use server";

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hashPassword, verifyPasswordHash } from "@/lib/auth/password";
import {
  CLIENT_COOKIE,
  CLIENT_SESSION_MAX_AGE,
  clientSessionConfigured,
  createClientSessionToken,
  requireClient,
} from "@/lib/client/auth";
import { findClientAccountByEmail, getClientAccount, updateClientAccount } from "@/lib/client/store";
import { getSite, readInbox, updateLead } from "@/lib/sites/store";
import { recordAudit } from "@/lib/sites/audit-log";
import type { ClientActionState, ClientAddonKey, ClientLaunchSection } from "@/lib/client/types";
import { emitEvent } from "@/lib/notifications/emit";

let dummyPasswordHash: Promise<string> | undefined;

const clientUploadExtensions: Record<string, string> = {
  "image/webp": "webp",
  "image/avif": "avif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/svg+xml": "svg",
};

const clientAddonKeys: ClientAddonKey[] = ["backlinks", "guest-posts", "ai-seo", "geo", "website-assistant"];

function normalizedEmail(value: FormDataEntryValue | null): string {
  return String(value ?? "").trim().toLowerCase();
}

function formText(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function validClientImagePath(value: string): boolean {
  return value === "" || /^\/(?:images|uploads)\/[a-z\d][a-z\d._-]*$/i.test(value);
}

function validEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function timingSafeFailure(): Promise<ClientActionState> {
  await new Promise((resolve) => setTimeout(resolve, 350));
  return { ok: false, message: "Email or password is incorrect, or this account is inactive." };
}

export async function loginClientAction(
  _previous: ClientActionState,
  data: FormData,
): Promise<ClientActionState> {
  if (!clientSessionConfigured()) {
    return {
      ok: false,
      message: "Client sign-in is unavailable. Contact the administrator to configure client session security.",
    };
  }
  const email = normalizedEmail(data.get("email"));
  const password = String(data.get("password") ?? "");
  const account = validEmail(email) ? await findClientAccountByEmail(email) : undefined;
  const storedHash = account?.passwordHash ?? await (dummyPasswordHash ??= hashPassword(randomBytes(32).toString("hex")));
  const passwordMatches = await verifyPasswordHash(password, storedHash);

  if (!account || !account.isActive || !passwordMatches) return timingSafeFailure();

  const cookieStore = await cookies();
  cookieStore.set(CLIENT_COOKIE, createClientSessionToken(account), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/client",
    maxAge: CLIENT_SESSION_MAX_AGE / 1000,
  });
  redirect("/client");
}

export async function logoutClientAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(CLIENT_COOKIE);
  redirect("/client/login");
}

export async function changeClientPasswordAction(
  _previous: ClientActionState,
  data: FormData,
): Promise<ClientActionState> {
  const session = await requireClient();
  const currentPassword = String(data.get("currentPassword") ?? "");
  const password = String(data.get("password") ?? "");
  const confirm = String(data.get("confirmPassword") ?? "");
  if (password !== confirm) return { ok: false, message: "The two new passwords do not match." };
  if (password.length < 10) {
    return { ok: false, message: "Use at least 10 characters for the new password." };
  }
  if (password.length > 200) {
    return { ok: false, message: "The new password must be 200 characters or fewer." };
  }
  if (currentPassword === password) {
    return { ok: false, message: "Choose a password different from your current password." };
  }

  try {
    const account = await getClientAccount(session.id);
    if (!account || !account.isActive) {
      return { ok: false, message: "Your account is unavailable. Sign in again." };
    }
    if (!(await verifyPasswordHash(currentPassword, account.passwordHash))) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      return { ok: false, message: "The current password is incorrect." };
    }

    const passwordHash = await hashPassword(password);
    const sessionVersion = randomUUID();
    const updatedAccount = await updateClientAccount(session.id, (current) => {
      if (!current.isActive || current.passwordHash !== account.passwordHash) {
        throw new Error("The password changed during this request. Sign in again.");
      }
      return { ...current, passwordHash, sessionVersion };
    });
    (await cookies()).set(CLIENT_COOKIE, createClientSessionToken(updatedAccount), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/client",
      maxAge: CLIENT_SESSION_MAX_AGE / 1000,
    });
    return { ok: true, message: "Your password has been changed." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "The new password could not be saved.",
    };
  }
}

export async function completeClientWelcomeAction(): Promise<void> {
  const account = await requireClient();
  await updateClientAccount(account.id, (current) => ({
    ...current,
    welcomeCompletedAt: current.welcomeCompletedAt ?? new Date().toISOString(),
  }));
  redirect("/client");
}

export async function uploadClientImageAction(
  _previous: ClientActionState,
  data: FormData,
): Promise<ClientActionState> {
  const session = await requireClient();
  try {
    const file = data.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, message: "Choose an image to upload." };
    }
    if (file.size > 8 * 1024 * 1024) {
      return { ok: false, message: "Images must be 8 MB or smaller." };
    }
    const extension = clientUploadExtensions[file.type];
    if (!extension) {
      return { ok: false, message: "Use a WebP, AVIF, JPEG, PNG or SVG image." };
    }

    const filename = `client-${createHash("sha256").update(session.siteId).digest("hex").slice(0,24)}-${randomUUID()}.${extension}`;
    const directory = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(path.join(directory, filename), Buffer.from(await file.arrayBuffer()));
    revalidatePath("/client/spinup");
    return { ok: true, message: `/uploads/${filename}` };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Image upload failed." };
  }
}

export async function submitClientLaunchAction(
  _previous: ClientActionState,
  data: FormData,
): Promise<ClientActionState> {
  const account = await requireClient();
  try {
    const site = await getSite(account.siteId);
    if (!site) return { ok: false, message: "The site assigned to this client login could not be found." };
    const home = site.pages.find((page) => page.slug === "home");
    if (!home) return { ok: false, message: "The site does not have a home page to prepare." };
    if (home.sections.length > 40) {
      return { ok: false, message: "This site has too many home page sections to submit through the client portal." };
    }

    const sections: ClientLaunchSection[] = [];
    for (const [index, section] of home.sections.entries()) {
      const title = formText(data, `section_title_${index}`);
      const body = formText(data, `section_body_${index}`);
      const image = formText(data, `section_image_${index}`);
      const imageAlt = formText(data, `section_image_alt_${index}`);
      const primaryLabel = formText(data, `section_primary_${index}`);
      const secondaryLabel = formText(data, `section_secondary_${index}`);
      if (title.length > 160 || body.length > 5000 || imageAlt.length > 300 || primaryLabel.length > 80 || secondaryLabel.length > 80) {
        return { ok: false, message: `The content in section ${index + 1} exceeds the allowed length.` };
      }
      if (!validClientImagePath(image) || (image.startsWith("/uploads/") && !image.startsWith("/uploads/client-"+createHash("sha256").update(account.siteId).digest("hex").slice(0,24)+"-") && image !== section.image && !section.items?.some(item=>item.src===image) && !site.business.images.some(item=>item.src===image))) {
        return { ok: false, message: `Choose a valid uploaded image for section ${index + 1}.` };
      }
      sections.push({
        sectionId: section.id,
        title,
        body,
        image,
        imageAlt,
        primaryLabel,
        secondaryLabel,
      });
    }

    const submittedAt = new Date().toISOString();
    await updateClientAccount(account.id, (current) => ({
      ...current,
      launchStage: "submitted",
      launchSubmittedAt: submittedAt,
      launchStartedAt: null,
      launchCompletedAt: null,
      launchSubmission: { submittedAt, sections },
    }));
    revalidatePath("/client");
    revalidatePath(`/admin/sites/${site.id}`);
    revalidatePath(`/admin/clients/${account.id}`);
    return { ok: true, message: "Your content was submitted for admin review." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Content could not be submitted." };
  }
}

export async function requestClientAddonAction(
  _previous: ClientActionState,
  data: FormData,
): Promise<ClientActionState> {
  const account = await requireClient();
  try {
    const addon = formText(data, "addon");
    if (!clientAddonKeys.includes(addon as ClientAddonKey)) {
      return { ok: false, message: "Choose a valid add-on." };
    }
    const requestedAt = new Date().toISOString();
    await updateClientAccount(account.id, (current) => {
      if (current.addonRequests.some((request) => request.addon === addon && request.status !== "complete" && request.status !== "rejected")) {
        throw new Error("You already have an open request for this add-on.");
      }
      return {
        ...current,
        addonRequests: [
          ...current.addonRequests,
          { id: randomUUID(), addon: addon as ClientAddonKey, requestedAt, status: "requested" },
        ],
      };
    });
    const site = await getSite(account.siteId);
    await emitEvent({
      type: "addon.requested",
      stage: "requested",
      siteId: account.siteId,
      entityType: "addon_request",
      entityId: addon,
      title: "Add-on requested",
      body: `${site?.business.name ?? "A client"} requested the ${addon} add-on.`,
      severity: "info",
      actorType: "client",
      actorId: account.id,
      hrefs: { admin: `/admin/clients/${account.id}`, client: "/client" },
      includeClient: true,
      clientAccountIds: [account.id],
    });
    revalidatePath("/client");
    revalidatePath(`/admin/clients/${account.id}`);
    revalidatePath(`/admin/sites/${account.siteId}`);
    return { ok: true, message: "Your add-on request was sent to the site administrator." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Add-on request could not be sent." };
  }
}

/** Clients may only mark their own site's leads read — never edit, assign, or delete. */
export async function markClientLeadReadAction(data: FormData) {
  const session = await requireClient();
  const siteId = formText(data, "siteId");
  const entry = formText(data, "entry");
  if (!entry || siteId !== session.siteId) throw Error("That inbox entry is not part of your website.");
  const lead = (await readInbox(session.siteId)).find((candidate) => candidate.id === entry);
  if (!lead) throw Error("Entry not found.");
  if (lead.status === "new") {
    await updateLead(session.siteId, entry, { status: "read" });
    await recordAudit({ actorType: "client", actorId: session.id, action: "lead.read", entityType: "site", entityId: session.siteId, summary: `Client marked lead ${entry} read` });
  }
  revalidatePath("/client/inbox");
}

export async function requestTechnologyChange(data: FormData) {
  const session = await requireClient();
  const request = String(data.get("request") ?? "").trim();
  if (!request || request.length > 500) throw Error("Describe your request in up to 500 characters.");
  await updateClientAccount(session.id, current => ({ ...current, technologyRequest: request }));
  revalidatePath("/client");
  revalidatePath("/admin/clients");
}
