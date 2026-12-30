import { NextResponse } from "next/server";
import { assertCronRequest } from "@/lib/integrations/cron-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = assertCronRequest(request);
  if (denied) return denied;
  // GBP review sync requires approved API access. Manual verified import remains available.
  return NextResponse.json({ ok: true, synced: 0, note: "Manual/verified review import active; GBP API sync not configured.", at: new Date().toISOString() });
}
