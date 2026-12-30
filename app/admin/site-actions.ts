"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/admin/auth";
import { getSite, updateSite } from "@/lib/sites/store";
import type { ActionState } from "./actions";

/** Form-button variant for use inside an existing form (bulk sites form). Value format: "<siteId>|<true|false>". */
export async function setSiteDemoSimpleAction(data: FormData): Promise<void> {
  await assertAdmin();
  const [siteId, value] = String(data.get("demoToggle") ?? "").split("|");
  if (!siteId || (value !== "true" && value !== "false")) return;
  const site = await getSite(siteId);
  if (!site) return;
  await updateSite(site.id, (current) => ({ ...current, isDemo: value === "true" }));
  revalidatePath("/admin/sites");
  revalidatePath("/employee/demos");
}

export async function setSiteDemoAction(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  await assertAdmin();
  const siteId = String(data.get("siteId") ?? "");
  const value = data.get("isDemo");
  if (value !== "true" && value !== "false") {
    return { ok: false, message: "Choose whether this site should appear in the employee demo catalog." };
  }
  const isDemo = value === "true";
  const site = await getSite(siteId);
  if (!site) return { ok: false, message: "Site not found." };
  try {
    await updateSite(site.id, (current) => ({ ...current, isDemo }));
    revalidatePath(`/admin/sites/${site.id}`);
    revalidatePath("/admin/sites");
    revalidatePath("/employee/demos");
    revalidatePath("/employee");
    return {
      ok: true,
      message: isDemo ? "This site is now in the employee demo catalog." : "This site was removed from the demo catalog.",
    };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Demo visibility could not be changed." };
  }
}
