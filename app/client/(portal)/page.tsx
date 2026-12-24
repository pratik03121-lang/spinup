import { notFound, redirect } from "next/navigation";
import { ClientPortalDashboard } from "@/components/client/client-portal-dashboard";
import { requireClient } from "@/lib/client/auth";
import { getClientAccount } from "@/lib/client/store";
import { getThemeOrFallback, getSite } from "@/lib/sites/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Client dashboard" };

export default async function ClientPortalPage() {
  const session = await requireClient();
  if (!session.welcomeCompletedAt) redirect("/client/welcome");
  const [account, site] = await Promise.all([
    getClientAccount(session.id),
    getSite(session.siteId),
  ]);
  if (!account || !site) notFound();
  const theme = await getThemeOrFallback(site.themeId);

  return (
    <ClientPortalDashboard
      account={{
        launchStage: account.launchStage,
        launchSubmittedAt: account.launchSubmittedAt,
        launchStartedAt: account.launchStartedAt,
        launchCompletedAt: account.launchCompletedAt,
        addonRequests: account.addonRequests,
      }}
      site={site}
      theme={theme}
    >
      <section className="client-design-preview-panel">
        <div className="client-design-preview-panel__head">
          <p className="client-eyebrow">Admin-selected design · {theme.name} theme</p>
          <h2>{site.business.name}</h2>
          <p>
            {account.launchStage === "live"
              ? "Preview your published website design. Use SPINUP to request content or image updates."
              : "Preview your selected website design. Use SPINUP to submit content and images for admin review."}
          </p>
          {account.launchStage !== "live" && (
            <span className={`client-launch-stage client-launch-stage--${account.launchStage}`}>
              {account.launchStage === "setup" ? "Content needed" : account.launchStage === "submitted" ? "Awaiting admin review" : "In admin review"}
            </span>
          )}
        </div>
        <iframe
          className="client-design-preview-panel__frame"
          src={`/sites/${encodeURIComponent(site.slug)}`}
          title={`${site.business.name} website design preview`}
        />
      </section>
    </ClientPortalDashboard>
  );
}
