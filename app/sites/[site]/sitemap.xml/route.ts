import { getSite, pagePath, siteBaseUrl } from "@/lib/sites/store";

export const dynamic = "force-dynamic";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ site: string }> },
) {
  const { site: slug } = await params;
  const site = await getSite(slug);

  if (!site || site.status !== "published") {
    return new Response(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n`,
      {
        headers: {
          "content-type": "application/xml; charset=utf-8",
          "x-robots-tag": "noindex",
        },
      },
    );
  }

  const base = siteBaseUrl(site);
  const lastModified = new Date(site.updatedAt).toISOString();

  const urls = site.pages
    .filter(page => !page.seo?.noIndex && (!page.seo?.canonical ||
      page.seo.canonical.replace(/\/$/, "") === `${base}${pagePath(page)}`.replace(/\/$/, "")))
    .map((page) => {
      const path = pagePath(page);
      const loc = path === "/" ? `${base}/` : `${base}${path}`;
      return [
        "  <url>",
        `    <loc>${escapeXml(loc)}</loc>`,
        `    <lastmod>${lastModified}</lastmod>`,
        `    <changefreq>${page.slug === "home" ? "weekly" : "monthly"}</changefreq>`,
        `    <priority>${page.slug === "home" ? "1.0" : "0.7"}</priority>`,
        "  </url>",
      ].join("\n");
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;

  return new Response(xml, {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=0, must-revalidate",
    },
  });
}
