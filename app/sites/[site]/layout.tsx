import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { ChatWidget } from "@/components/site/chat-widget";
import { websiteAnswers } from "@/lib/chat/assistant";
import { SiteFooter } from "@/components/site/tenant-footer";
import { SiteHeader } from "@/components/site/tenant-header";
import { SiteUtilityBar } from "@/components/site/tenant-sections";
import { TenantAnalytics } from "@/components/site/tenant-analytics";
import { siteBasePath } from "@/lib/sites/request";
import { getSite, getThemeOrFallback } from "@/lib/sites/store";
import { themeStyle } from "@/lib/sites/theme";
import "../tenant.css";

export const dynamic = "force-dynamic";

type LayoutProps = {
  children: ReactNode;
  params: Promise<{ site: string }>;
};

export default async function TenantLayout({ children, params }: LayoutProps) {
  const { site: slug } = await params;
  const site = await getSite(slug);
  if (!site) notFound();

  const theme = await getThemeOrFallback(site.themeId);
  const basePath = await siteBasePath(site);

  const answers=websiteAnswers(site,basePath);

  return (
    <div
      className="tenant-site"
      style={themeStyle(theme)}
      data-layout={theme.tokens.layout}
      data-buttons={theme.tokens.buttonStyle}
      data-hero={theme.tokens.heroStyle}
    >
      <TenantAnalytics siteId={site.id} siteSlug={site.slug} plan={site.plan} technology={site.technology} />
      <SiteHeader site={site} basePath={basePath} />
      <main id="main">{children}</main>
      <SiteFooter site={site} basePath={basePath} />
      {site.chat && Object.keys(answers).length>0 && <ChatWidget key={site.id} welcome={site.chat.welcomeMessage} answers={answers} />}
      <SiteUtilityBar site={site} basePath={basePath} />
    </div>
  );
}
