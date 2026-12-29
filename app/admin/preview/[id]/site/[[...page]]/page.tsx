import { isEmployeeAuthenticated } from "@/lib/employee/auth";
import { notFound } from "next/navigation";
import { getTheme } from "@/lib/sites/store";
import { sampleSite } from "@/lib/sites/theme-sample";
import { themeStyle } from "@/lib/sites/theme";
import { SiteHeader } from "@/components/site/tenant-header";
import { SiteFooter } from "@/components/site/tenant-footer";
import { SiteSections, SiteUtilityBar } from "@/components/site/tenant-sections";
import { SampleLinks } from "@/components/admin/preview-window";
import "@/app/sites/tenant.css";

export const metadata = { title: "Sample website" };

export default async function SamplePage({ params }: { params: Promise<{ id: string; page?: string[] }> }) {
  const { id, page = [] } = await params;
  const theme = await getTheme(id);
  if (!theme || page.length > 1) notFound();
  const site = sampleSite(theme);
  const pageSlug = page[0] ?? "home";
  if (!site.pages.some(p => p.slug === pageSlug)) notFound();
  const basePath = `/${await isEmployeeAuthenticated() ? "employee" : "admin"}/preview/${encodeURIComponent(id)}/site`;
  return <SampleLinks>
    <div className="tenant-site" style={themeStyle(theme)} data-layout={theme.tokens.layout}
      data-buttons={theme.tokens.buttonStyle} data-hero={theme.tokens.heroStyle}>
      <SiteHeader site={site} basePath={basePath} />
      <main id="main"><article>
        <SiteSections site={site} theme={theme} pageSlug={pageSlug} basePath={basePath} />
      </article></main>
      <SiteFooter site={site} basePath={basePath} />
      <SiteUtilityBar site={site} basePath={basePath} />
    </div>
  </SampleLinks>;
}
