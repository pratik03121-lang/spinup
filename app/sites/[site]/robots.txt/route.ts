import { getSite, siteBaseUrl } from "@/lib/sites/store";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ site: string }> },
) {
  const { site: slug } = await params;
  const site = await getSite(slug);

  if (!site || site.status !== "published") {
    return new Response("User-agent: *\nDisallow: /\n", {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "x-robots-tag": "noindex",
        "cache-control": "no-store",
      },
    });
  }

  const base = siteBaseUrl(site);
  const host = new URL(base).host;
  const body = [
    "User-agent: *",
    "Allow: /",
    "",
    `Host: ${host}`,
    `Sitemap: ${base}/sitemap.xml`,
    "",
  ].join("\n");

  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=0, s-maxage=3600",
    },
  });
}
