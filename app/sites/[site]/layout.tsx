import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { ChatWidget } from "@/components/site/chat-widget";
import { liveStore } from "@/lib/chat/live-store";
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
  const live=liveStore.available&&site.status==="published"&&site.chat?.enabled&&site.chat.liveChatEnabled&&site.chat.mode==="bot_plus_live"
    ? {slug:site.slug,handoff:site.chat.handoffMessage,offline:site.chat.offlineMessage}:undefined;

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
      {site.chat && (Object.keys(answers).length>0||live) && <ChatWidget key={site.id} name={site.business.name} welcome={site.chat.welcomeMessage} answers={answers} live={live} />}
      <SiteUtilityBar site={site} basePath={basePath} />
    </div>
  );
}
