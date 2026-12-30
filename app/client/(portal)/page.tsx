import { developmentStage, revision } from "@/lib/export/content";
import { requestTechnologyChange } from "../actions";
import { technologyLabels } from "@/lib/sites/plans";
import { notFound, redirect } from "next/navigation";
import { ClientPortalDashboard } from "@/components/client/client-portal-dashboard";
import { requireClient } from "@/lib/client/auth";
import { getClientAccount } from "@/lib/client/store";
import { getThemeOrFallback, getSite } from "@/lib/sites/store";
import { latestSeoSnapshot } from "@/lib/sites/seo-history";
import { readRankData } from "@/lib/sites/rank-history";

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
      site={{...site,notes:"",deployment:undefined,exports:undefined,offPage:undefined}}
      theme={theme}
      seoSnapshot={await latestSeoSnapshot(site.id)}
      rankSummary={await (async () => {
        const rank = await readRankData(site.id);
        const latestByKeyword = new Map<string, (typeof rank.snapshots)[number]>();
        for (const s of rank.snapshots) {
          if (!s.keywordId) continue;
          const current = latestByKeyword.get(s.keywordId);
          if (!current || s.date > current.date) latestByKeyword.set(s.keywordId, s);
        }
        const positions = [...latestByKeyword.values()].map((s) => s.position);
        return {
          tracked: rank.keywords.length,
          top10: positions.filter((p) => p <= 10).length,
          averagePosition: positions.length ? Math.round((positions.reduce((a, b) => a + b, 0) / positions.length) * 10) / 10 : null,
        };
      })()}
    >
      <section className="client-design-preview-panel">
        <div className="client-design-preview-panel__head">
          <p className="client-eyebrow">Admin-selected design · {theme.name} theme</p>
          <h2>{site.business.name}</h2>
          <p>{technologyLabels[site.technology ?? "nextjs"]} {site.technology === "wordpress-acf" && "· Design simulation"}</p>
          <p>{developmentStage(site,theme,account.launchStage)}</p>
          <progress max={4} value={{setup:1,submitted:2,in_progress:3,live:4}[account.launchStage]} aria-label="Launch progress"/>
          {site.deployment?.website && <a href={site.deployment.website}>Visit website</a>}
          {site.deployment?.dashboard && site.deployment.completed.includes("CMS") && (site.technology!=="wordpress-acf" || site.deployment.completed.includes("WordPress"))
            ? <a href={site.deployment.dashboard}>Open {site.technology === "wordpress-acf" ? "WordPress" : "CMS"} Dashboard</a>
            : <p>Dashboard access pending</p>}
          {site.deployment?.clientDownload && site.deployment.readyRevision === revision(site,theme) && <form action={"/client/export/"+site.id} method="post"><button name="kind" value="source">Download approved source</button></form>}
          <form action={requestTechnologyChange}>
            <label>Request a technology change <input name="request" required maxLength={500} defaultValue={account.technologyRequest}/></label>
            <button>Send for review</button>
          </form>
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
