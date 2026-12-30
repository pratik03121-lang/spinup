import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { readSites } from "@/lib/sites/store";
import { syncSiteRankings } from "@/lib/sites/rank-history";
import { recordAudit } from "@/lib/sites/audit-log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Daily Search Console rank sync for connected sites. Secured by CRON_SECRET. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "Cron disabled: set CRON_SECRET." }, { status: 401 });
  const provided = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const sites = await readSites();
  const results: { site: string; ok: boolean; rows?: number; error?: string }[] = [];
  for (const site of sites) {
    if (!site.gscProperty && !site.domains[0]) continue;
    const result = await syncSiteRankings(site);
    results.push({ site: site.slug, ok: result.ok, rows: result.rows, error: result.error });
    if (result.ok) {
      await recordAudit({ actorType: "system", actorId: "cron", action: "rankings.synced", entityType: "site", entityId: site.id, summary: `Daily rank sync: ${result.rows} rows` });
    }
  }
  return NextResponse.json({ ok: true, at: new Date().toISOString(), results });
}
