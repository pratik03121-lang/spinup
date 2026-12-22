import type { Metadata } from "next";
import type { Site, SitePage } from "@/lib/sites/types";
import { pagePath, siteBaseUrl, sitePageUrl } from "@/lib/sites/store";
import { socialPhoto } from "./page-seo";

export function buildSiteMetadata(site: Site, page: SitePage): Metadata {
  const base = siteBaseUrl(site);
  const url = site.status === "published" && page.seo?.canonical || sitePageUrl(site, page);
  const photo = socialPhoto(site, page);
  const image = { url: new URL(photo.src, base).href, alt: photo.alt };
  const title = page.seoTitle || site.seo.title;
  const description = page.seoDescription || site.seo.description;
  const index = site.status === "published" && !page.seo?.noIndex;
  const follow = site.status === "published" && !page.seo?.noFollow;
  const social = {
    title: page.seo?.socialTitle || title,
    description: page.seo?.socialDescription || description,
    images: [image],
  };

  return {
    metadataBase: new URL(base),
    verification: site.status === "published" ? {
      google: site.seo.googleVerification || undefined,
      other: site.seo.bingVerification ? { "msvalidate.01": site.seo.bingVerification } : undefined,
    } : {},
    title: { absolute: title },
    description,
    alternates: {
      canonical: url,
    },
    robots: {
      index,
      follow,
      googleBot: {
        index,
        follow,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: site.business.name,
      url,
      ...social,
    },
    twitter: {
      card: "summary_large_image",
      ...social,
    },
  };
}

export function sitePagePath(site: Site, page: SitePage): string {
  return `${siteBaseUrl(site)}${pagePath(page) === "/" ? "" : pagePath(page)}`;
}
