"use server";
import { assertAdmin } from "@/lib/admin/auth";
import { getTheme, updateSite } from "@/lib/sites/store";
import { deploymentSchema } from "@/lib/sites/deployment";
import { blockers, revision, content, media } from "@/lib/export/content";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function saveDeployment(data: FormData) {
  await assertAdmin();
  const id = String(data.get("id"));
  const theme = await getTheme(String(data.get("theme")));
  const config = deploymentSchema.parse({...Object.fromEntries(data), checks:data.getAll("checks"), completed:data.getAll("completed"), clientDownload:data.has("clientDownload")});
  if (!theme) throw Error("Missing theme");
  const ready = data.get("action") === "ready";
  if (ready) {
    const {getSite} = await import("@/lib/sites/store");
    const site = await getSite(id);
    if (!site) throw Error("Missing site");
    try { await media(content(site,theme),site.id); }
    catch { redirect("/admin/sites/"+encodeURIComponent(id)+"?tab=deployment&result=media"); }
  }
  const saved = await updateSite(id, current => {
    if (current.themeId !== theme.id || revision(current,theme) !== data.get("revision")) throw Error("Site changed. Refresh.");
    const next = {...current, deployment:config};
    if (ready && !blockers(next,theme).length && theme.exportEnabled !== false) config.readyRevision = revision(next,theme);
    return next;
  });
  revalidatePath("/admin/sites/"+id);
  redirect("/admin/sites/"+encodeURIComponent(id)+"?tab=deployment&result="+(ready && !saved.deployment?.readyRevision ? "pending" : "saved"));
}
