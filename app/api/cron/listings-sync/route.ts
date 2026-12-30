import { NextResponse } from "next/server";
import { assertCronRequest } from "@/lib/integrations/cron-auth";
import { readSites } from "@/lib/sites/store";
import { getListingConnection } from "@/lib/listings/store";
import { checkListing } from "@/lib/listings/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = assertCronRequest(request);
  if (denied) return denied;
  const sites = await readSites();
  let checked = 0;
  for (const site of sites) {
    const conn = await getListingConnection(site.id);
    if (!conn || conn.status === "disconnected") continue;
    await checkListing(site, "cron");
    checked++;
  }
  return NextResponse.json({ ok: true, checked, at: new Date().toISOString() });
}
