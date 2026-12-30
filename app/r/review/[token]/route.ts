import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { getReviewRequestByTokenHash, markReviewRequestOpened } from "@/lib/reviews/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function hashToken(token: string) { return createHash("sha256").update(token).digest("hex"); }

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  if (!token || token.length < 16) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const row = await getReviewRequestByTokenHash(hashToken(token));
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try { await markReviewRequestOpened(row.tokenHash); } catch { /* ignore */ }
  return NextResponse.redirect(row.profileUrl, 302);
}
