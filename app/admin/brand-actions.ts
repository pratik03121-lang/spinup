"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin/auth";
import { deleteBrand, upsertBrand } from "@/lib/sites/brands";
import { readSites, upsertSite } from "@/lib/sites/store";

function s(v: FormDataEntryValue | null) { return String(v ?? "").trim(); }
export async function saveBrandAction(formData: FormData) {
  await requireAdmin();
  await upsertBrand({
    id: s(formData.get("id")) || undefined,
    name: s(formData.get("name")),
    slug: s(formData.get("slug")).toLowerCase().replace(/[^a-z0-9-]+/g,'-').replace(/^-+|-+$/g,''),
    defaultThemeId: s(formData.get("defaultThemeId")) || undefined,
    defaultPlan: (s(formData.get("defaultPlan")) || undefined) as any,
    defaultTechnology: (s(formData.get("defaultTechnology")) || undefined) as any,
    finderEnabled: formData.get("finderEnabled") === "on",
    notes: s(formData.get("notes")) || undefined,
  });
  revalidatePath("/admin/brands");
}
export async function deleteBrandAction(formData: FormData) {
  await requireAdmin();
  const id = s(formData.get("id")); if (!id) return;
  await deleteBrand(id); revalidatePath("/admin/brands");
}
export async function bulkAssignBrandAction(formData: FormData) {
  await requireAdmin();
  const brandId = s(formData.get("brandId")) || undefined;
  const siteIds = formData.getAll("siteIds").map(String).filter(Boolean);
  const sites = await readSites();
  for (const site of sites) {
    if (!siteIds.includes(site.id)) continue;
    await upsertSite({ ...site, brandId, isLocation: true, updatedAt: new Date().toISOString() });
  }
  revalidatePath("/admin/brands");
  revalidatePath("/admin/sites");
}
