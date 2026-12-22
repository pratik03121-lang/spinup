import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { SiteSections } from "@/components/site/tenant-sections";
import {
  buildSiteBreadcrumbJsonLd,
  buildSiteBusinessJsonLd,
  buildSiteFaqJsonLd,
  buildSiteWebsiteJsonLd,
  buildWebPage,
} from "@/lib/sites/jsonld";
import { siteBasePath } from "@/lib/sites/request";
import { buildSiteMetadata } from "@/lib/sites/seo";
import { getSite, getThemeOrFallback } from "@/lib/sites/store";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ site: string }>;
};

async function resolvePage(slug: string) {
  const site = await getSite(slug);
  const page = site?.pages.find((entry) => entry.slug === "home");
  return { site, page };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { site: slug } = await params;
  const { site, page } = await resolvePage(slug);
  if (!site || !page) {
    return {
      title: "Page not found",
      robots: { index: false, follow: false },
    };
  }
  return buildSiteMetadata(site, page);
}

export default async function TenantHomePage({ params }: PageProps) {
  const { site: slug } = await params;
  const { site, page } = await resolvePage(slug);
  if (!site || !page) notFound();

  const theme = await getThemeOrFallback(site.themeId);
  const basePath = await siteBasePath(site);
  const faq = buildSiteFaqJsonLd(site, page);

  return (
    <>
      <JsonLd data={buildSiteBusinessJsonLd(site)} id="site-business-schema" />
      <JsonLd data={buildSiteWebsiteJsonLd(site)} id="site-website-schema" />
      <JsonLd data={buildWebPage(site, page)} id="site-page-schema" />
      <JsonLd data={buildSiteBreadcrumbJsonLd(site, page)} id="site-breadcrumb-schema" />
      {faq && <JsonLd data={faq} id="site-faq-schema" />}

      <article>
        <SiteSections site={site} theme={theme} basePath={basePath} pageSlug={page.slug} />
      </article>
    </>
  );
}
