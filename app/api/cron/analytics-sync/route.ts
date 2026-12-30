import { NextResponse } from "next/server";
import { assertCronRequest } from "@/lib/integrations/cron-auth";
import { listAnalyticsConnections } from "@/lib/analytics/store";
import { syncAnalytics } from "@/lib/analytics/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = assertCronRequest(request);
  if (denied) return denied;
  const connections = (await listAnalyticsConnections()).filter((c) => c.status === "connected" || c.ga4PropertyId || c.gscSiteUrl);
  let synced = 0;
  const errors: string[] = [];
  for (const conn of connections) {
    try { await syncAnalytics(conn.siteId, { days: 3, actor: "cron" }); synced++; }
    catch (e) { errors.push(`${conn.siteId}: ${e instanceof Error ? e.message : "error"}`); }
  }
  return NextResponse.json({ ok: true, synced, errors: errors.slice(0, 10), at: new Date().toISOString() });
}
