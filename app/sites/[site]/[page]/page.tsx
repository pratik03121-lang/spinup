import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { SiteSections } from "@/components/site/tenant-sections";
import {
  buildSiteBreadcrumbJsonLd,
  buildSiteFaqJsonLd,
  buildWebPage,
} from "@/lib/sites/jsonld";
import { siteBasePath } from "@/lib/sites/request";
import { buildSiteMetadata } from "@/lib/sites/seo";
import { getSite, getThemeOrFallback } from "@/lib/sites/store";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ site: string; page: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { site: slug, page: pageSlug } = await params;
  const site = await getSite(slug);
  const page = site?.pages.find((entry) => entry.slug === pageSlug);
  if (!site || !page) {
    return {
      title: "Page not found",
      robots: { index: false, follow: false },
    };
  }
  return buildSiteMetadata(site, page);
}

export default async function TenantPage({ params }: PageProps) {
  const { site: slug, page: pageSlug } = await params;
  const site = await getSite(slug);
  const page = site?.pages.find((entry) => entry.slug === pageSlug);
  if (!site || !page) notFound();

  const theme = await getThemeOrFallback(site.themeId);
  const basePath = await siteBasePath(site);
  const faq = buildSiteFaqJsonLd(site, page);

  return (
    <>
      <JsonLd data={buildSiteBreadcrumbJsonLd(site, page)} id="site-breadcrumb-schema" />
      <JsonLd data={buildWebPage(site, page)} id="site-page-schema" />
      {faq && <JsonLd data={faq} id="site-faq-schema" />}

      <article>
        <SiteSections site={site} theme={theme} basePath={basePath} pageSlug={page.slug} />
      </article>
    </>
  );
}
