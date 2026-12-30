import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getThemeOrFallback, readSites } from "@/lib/sites/store";
import { generateSeoSnapshot } from "@/lib/sites/seo-history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Daily SEO snapshot generation for published sites. Secured by CRON_SECRET
 * (Vercel Cron sends it as a Bearer token when configured). Disabled when
 * the secret is unset.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "Cron disabled: set CRON_SECRET." }, { status: 401 });
  const provided = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const sites = (await readSites()).filter((s) => s.status === "published");
  let generated = 0;
  for (const site of sites) {
    const { tokens } = await getThemeOrFallback(site.themeId);
    await generateSeoSnapshot(site, tokens, "cron");
    generated++;
  }
  return NextResponse.json({ ok: true, generated, at: new Date().toISOString() });
}
