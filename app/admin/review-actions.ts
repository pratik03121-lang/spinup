"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomUUID, createHash } from "node:crypto";
import { assertAdmin } from "@/lib/admin/auth";
import { assertAdminSiteAccess } from "@/lib/integrations/site-access";
import { getSite } from "@/lib/sites/store";
import { saveReviewRequest, saveReviewRecord } from "@/lib/reviews/store";

function now() { return new Date().toISOString(); }
function hashToken(token: string) { return createHash("sha256").update(token).digest("hex"); }

export async function createReviewRequestAction(formData: FormData) {
  await assertAdmin();
  const siteId = String(formData.get("siteId") || "");
  const site = await assertAdminSiteAccess(siteId);
  const profileUrl = String(formData.get("profileUrl") || "").trim();
  if (!/^https?:\/\//.test(profileUrl)) redirect(`/admin/sites/${siteId}/reviews?error=${encodeURIComponent("Enter a valid review URL.")}`);
  const token = randomUUID().replace(/-/g, "") + randomUUID().replace(/-/g, "");
  const req = {
    id: randomUUID(), siteId, channel: "link" as const,
    recipientName: String(formData.get("recipientName") || "").slice(0, 200),
    recipientContact: "",
    profileId: String(formData.get("profileId") || "").slice(0, 100),
    profileUrl,
    tokenHash: hashToken(token),
    status: "created" as const,
    createdAt: now(), sentAt: null, openedAt: null, notes: String(formData.get("notes") || "").slice(0, 1000),
  };
  await saveReviewRequest(req);
  revalidatePath(`/admin/sites/${siteId}/reviews`);
  const appUrl = process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";
  const link = `${appUrl.replace(/\/$/, "")}/r/review/${token}`;
  redirect(`/admin/sites/${siteId}/reviews?created=1&link=${encodeURIComponent(link)}`);
}

export async function importReviewAction(formData: FormData) {
  await assertAdmin();
  const siteId = String(formData.get("siteId") || "");
  await assertAdminSiteAccess(siteId);
  const rating = Math.max(1, Math.min(5, Number(formData.get("rating") || 5)));
  const sentiment = rating <= 2 ? "negative" : rating === 3 ? "neutral" : "positive";
  await saveReviewRecord({
    id: randomUUID(), siteId, source: "manual_verified",
    externalId: "", profileUrl: String(formData.get("profileUrl") || "").trim(),
    author: String(formData.get("author") || "").trim().slice(0,200),
    rating, body: String(formData.get("body") || "").trim().slice(0,5000),
    publishedAt: String(formData.get("publishedAt") || "").trim(),
    fetchedAt: now(), sentiment, status: rating <= 2 ? "needs_response" : "new",
    responseText: "", respondedAt: null,
  });
  revalidatePath(`/admin/sites/${siteId}/reviews`);
  redirect(`/admin/sites/${siteId}/reviews?imported=1`);
}

export async function updateReviewStatusAction(formData: FormData) {
  await assertAdmin();
  const siteId = String(formData.get("siteId") || "");
  await assertAdminSiteAccess(siteId);
  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "new") as any;
  const responseText = String(formData.get("responseText") || "").slice(0, 5000);
  // load existing by listing all (small scale) then save
  const { listReviewRecords } = await import("@/lib/reviews/store");
  const all = await listReviewRecords(siteId);
  const existing = all.find((r) => r.id === id);
  if (!existing) redirect(`/admin/sites/${siteId}/reviews?error=Review not found`);
  await saveReviewRecord({ ...existing, status, responseText, respondedAt: status === "responded" ? now() : existing.respondedAt });
  revalidatePath(`/admin/sites/${siteId}/reviews`);
  redirect(`/admin/sites/${siteId}/reviews?updated=1`);
}
