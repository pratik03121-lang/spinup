import { NextResponse } from "next/server";
import { getNotificationSummary, markAllReadForScope, markReadForScope, resolveAudience } from "@/lib/notifications/server";
import type { NotificationScope } from "@/lib/notifications/server";

function scopeFrom(value: string | null): NotificationScope | null {
  return value === "admin" || value === "client" || value === "employee" ? value : null;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const scope = scopeFrom(searchParams.get("scope"));
  if (!scope) return NextResponse.json({ error: "Invalid scope" }, { status: 400 });
  const audience = await resolveAudience(scope);
  if (!audience) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const summary = await getNotificationSummary(scope);
  return NextResponse.json(summary, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  let body: { scope?: string; action?: string; id?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const scope = scopeFrom(body.scope ?? null);
  if (!scope) return NextResponse.json({ error: "Invalid scope" }, { status: 400 });
  const audience = await resolveAudience(scope);
  if (!audience) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (body.action === "readAll") {
    await markAllReadForScope(scope);
  } else if (body.action === "read" && typeof body.id === "string") {
    await markReadForScope(scope, body.id);
  } else {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }
  const summary = await getNotificationSummary(scope);
  return NextResponse.json(summary, { headers: { "Cache-Control": "private, no-store" } });
}
