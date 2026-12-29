import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { findSiteByDomain } from "@/lib/sites/store";

const RESERVED_PREFIXES = [
  "/_next",
  "/images",
  "/samples",
  "/uploads",
  "/admin",
  "/employee",
  "/client",
  "/api",
  "/sites",
  "/locations",
  "/.well-known",
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (RESERVED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return NextResponse.next();
  }

  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  const site = await findSiteByDomain(host.split(",")[0]);
  if (site?.status !== "published") return NextResponse.next();

  const url = request.nextUrl.clone();

  if (pathname === "/sitemap.xml") {
    url.pathname = `/sites/${site.slug}/sitemap.xml`;
    return NextResponse.rewrite(url);
  }

  if (pathname === "/robots.txt") {
    url.pathname = `/sites/${site.slug}/robots.txt`;
    return NextResponse.rewrite(url);
  }

  if (pathname === "/" || pathname === "") {
    url.pathname = `/sites/${site.slug}`;
  } else {
    const pageSlug = pathname.replace(/^\/+|\/+$/g, "");
    url.pathname = `/sites/${site.slug}/${pageSlug}`;
  }

  const response = NextResponse.rewrite(url);
  response.headers.set("x-spinup-site", site.slug);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
