import "server-only";
import { assertAdmin } from "@/lib/admin/auth";
import { getClientSession } from "@/lib/client/auth";
import { getSite } from "@/lib/sites/store";

export async function assertAdminSiteAccess(siteId: string) {
  await assertAdmin();
  const site = await getSite(siteId);
  if (!site) throw new Error("Site not found.");
  return site;
}

export async function assertClientOrAdminSiteAccess(siteId: string) {
  try {
    await assertAdmin();
    const site = await getSite(siteId);
    if (!site) throw new Error("Site not found.");
    return { site, role: "admin" as const };
  } catch {
    const client = await getClientSession();
    if (!client || client.siteId !== siteId) throw new Error("Unauthorized.");
    const site = await getSite(siteId);
    if (!site) throw new Error("Site not found.");
    return { site, role: "client" as const, account: client };
  }
}
