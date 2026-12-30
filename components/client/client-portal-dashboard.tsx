import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { resolveCta } from "@/lib/sites/cta";
import type { ClientAccount } from "@/lib/client/types";
import type { Site, Theme } from "@/lib/sites/types";
import { paymentGatewayLabels, planFor } from "@/lib/sites/plans";
import { ClientAddonRequests } from "./client-addon-requests";

type LaunchStatus = Pick<
  ClientAccount,
  "launchStage" | "launchSubmittedAt" | "launchStartedAt" | "launchCompletedAt" | "addonRequests"
>;

function formatTime(value: string | null): string {
  if (!value) return "Waiting";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function launchProgress(status: LaunchStatus["launchStage"]): number {
  if (status === "live") return 100;
  if (status === "in_progress") return 66;
  if (status === "submitted") return 33;
  return 0;
}

const launchStageLabels: Record<LaunchStatus["launchStage"], string> = {
  setup: "Action needed",
  submitted: "Submitted for review",
  in_progress: "In progress",
  live: "Website live",
};

function Timeline({ account }: { account: LaunchStatus }) {
  const stages = [
    { title: "Content submitted", time: account.launchSubmittedAt, complete: account.launchStage !== "setup" },
    { title: "Admin review & build", time: account.launchStartedAt, complete: account.launchStage === "in_progress" || account.launchStage === "live" },
    { title: "Website live", time: account.launchCompletedAt, complete: account.launchStage === "live" },
  ];

  return (
    <section className="client-launch-progress" aria-label="Website launch progress">
      <div className="client-launch-progress__head">
        <div>
          <p className="client-eyebrow">Launch timeline</p>
          <h2>{account.launchStage === "live" ? "Your website is live" : "Your website launch"}</h2>
        </div>
        <strong>{launchProgress(account.launchStage)}%</strong>
      </div>
      <div
        className="client-progress-track"
        role="progressbar"
        aria-label="Website launch progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={launchProgress(account.launchStage)}
      >
        <span style={{ width: `${launchProgress(account.launchStage)}%` }} />
      </div>
      <ol className="client-launch-timeline">
        {stages.map((stage) => (
          <li key={stage.title} className={stage.complete ? "is-complete" : undefined}>
            <span className="client-launch-timeline__marker" aria-hidden="true" />
            <div>
              <strong>{stage.title}</strong>
              <time>{formatTime(stage.time)}</time>
            </div>
          </li>
        ))}
      </ol>
      {account.launchStage === "setup" && (
        <p className="client-workspace-hint">
          Your admin selected the design. Use <strong>SPINUP</strong> to add copy and images, then send them for review.
        </p>
      )}
      {account.launchStage === "submitted" && (
        <p className="client-workspace-hint">Your content is with the site administrator for review.</p>
      )}
      {account.launchStage === "in_progress" && (
        <p className="client-workspace-hint">The administrator is reviewing your content and preparing the site for launch.</p>
      )}
    </section>
  );
}

function ThemePreview({ site, theme }: { site: Site; theme: Theme }) {
  const tokens = theme.tokens;
  const plan = planFor(site);
  const style = {
    background: tokens.darkBackground,
    color: tokens.darkInk,
    borderRadius: tokens.radius,
  } satisfies CSSProperties;

  return (
    <section className="client-selected-theme" aria-label="Finalized design">
      <p className="client-eyebrow">{site.themeLocked ? "Finalized design" : "Selected design"}</p>
      <div className="client-selected-theme__preview" style={style}>
        <small>{theme.name} · {plan.name}</small>
        <strong>{site.business.name}</strong>
        <span>{site.business.tagline}</span>
        <i style={{ background: tokens.accent, color: tokens.accentContrast }}>
          {site.business.contact.reservationLabel}
        </i>
      </div>
      <div className="client-theme-swatches" aria-label={`${theme.name} color palette`}>
        {[tokens.background, tokens.surface, tokens.ink, tokens.accent, tokens.darkBackground].map((color, index) => (
          <span key={`${color}-${index}`} style={{ background: color }} />
        ))}
      </div>
      <span className="client-selected-theme__name">
        {theme.name} theme{site.themeLocked ? " (Finalized)" : ""}
      </span>
    </section>
  );
}

function SeoFeatureChecklist({ site }: { site: Site }) {
  const plan = planFor(site);
  const gateways = (site.store?.gateways ?? [])
    .map((key) => paymentGatewayLabels[key])
    .join(", ");
  const features = [
    { label: plan.showcasePages ? "8–10 page showcase" : "4-page local site", included: true },
    { label: plan.onlineStore ? `Online store & payments${gateways ? ` (${gateways})` : ""}` : "Online store & payments", included: plan.onlineStore },
    { label: "On-page SEO", included: true },
    { label: "Local SEO", included: true },
    { label: "Technical SEO", included: true },
    { label: "GEO answer blocks", included: plan.geoAnswers },
    { label: "AI-assisted SEO drafts", included: plan.aiSeo },
    { label: "Off-page SEO tracking", included: plan.offPageReport },
  ];

  return (
    <section className="client-seo-checklist" aria-label="SEO features included in your plan">
      <p className="client-eyebrow">SEO coverage</p>
      <h2>Included features</h2>
      <p className="client-seo-checklist__intro">{plan.name} plan features</p>
      <ul>
        {features.map((feature) => (
          <li key={feature.label}>
            <input
              type="checkbox"
              checked={feature.included}
              disabled
              aria-label={`${feature.label}: ${feature.included ? "included" : "not included"}`}
            />
            <span>
              <strong>{feature.label}</strong>
              <small>{feature.included ? "Included" : "Not included in this plan"}</small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CtaPreview({ site, theme }: { site: Site; theme: Theme }) {
  const cta = resolveCta(site);
  const tokens = theme.tokens;
  return (
    <section className="client-workspace-panel" id="cta-options">
      <p className="client-eyebrow">Theme buttons</p>
      <h2>Call-to-action buttons</h2>
      <p>These button styles and labels are selected by your site administrator.</p>
      <div className="client-cta-preview" style={{ background: tokens.surface, borderColor: tokens.border }}>
        <strong>{cta.title}</strong>
        <span>{cta.body || "Help visitors take the next step."}</span>
        <div className="client-cta-preview__buttons">
          {cta.enabled && (
            <>
              <span className={`client-theme-button client-theme-button--${tokens.buttonStyle}`} style={{ background: tokens.accent, color: tokens.accentContrast, borderColor: tokens.accent }}>
                {cta.primaryLabel}
              </span>
              {cta.secondaryLabel && (
                <span className={`client-theme-button client-theme-button--secondary client-theme-button--${tokens.buttonStyle}`} style={{ color: tokens.ink, borderColor: tokens.border }}>
                  {cta.secondaryLabel}
                </span>
              )}
            </>
          )}
          {!cta.enabled && <span className="client-workspace-hint">The site-wide CTA band is currently disabled.</span>}
        </div>
      </div>
    </section>
  );
}

export function ClientPortalDashboard({
  account,
  site,
  theme,
  children,
  seoSnapshot,
  rankSummary,
}: {
  account: LaunchStatus;
  site: Site;
  theme: Theme;
  children: ReactNode;
  seoSnapshot?: { score: number; grade: string; createdAt: string } | null;
  rankSummary?: { tracked: number; top10: number; averagePosition: number | null } | null;
}) {
  return (
    <div className="client-dashboard">
      <header className="client-dashboard-intro">
        <div>
          <p className="client-eyebrow">Client workspace</p>
          <h1>Website overview</h1>
          <p>Track your launch, review the design and manage requests for your website.</p>
        </div>
        <span className={`client-launch-stage client-launch-stage--${account.launchStage}`}>
          {launchStageLabels[account.launchStage]}
        </span>
      </header>
      <div className="client-workspace">
        <div className="client-workspace__main">
          {(account.launchStage !== "live" || account.launchCompletedAt) && <Timeline account={account} />}
          <div id="design-preview">{children}</div>
          <CtaPreview site={site} theme={theme} />
          <section className="client-workspace-panel" id="addons">
            <p className="client-eyebrow">Optional services</p>
            <h2>Request an add-on</h2>
            <p>Send a request to your administrator. They will confirm availability and next steps; no payment is taken here.</p>
            <ClientAddonRequests requests={account.addonRequests} />
          </section>
        </div>
        <aside className="client-workspace__sidebar">
          <Link href="/client/spinup" className="client-spinup-button">
            <span>SPINUP</span>
            <small>{account.launchStage === "live" ? "Update your website" : "Prepare your website"}</small>
          </Link>
          <nav className="client-workspace-nav" aria-label="Client dashboard sections">
            <p className="client-workspace-nav__label">Workspace</p>
            <a href="#design-preview">Design preview</a>
            <a href="#cta-options">CTA buttons</a>
            <a href="#addons">Add-ons</a>
          </nav>
          <SeoFeatureChecklist site={site} />
          {seoSnapshot && (
            <section className="client-seo-checklist" aria-label="Latest SEO score">
              <p className="client-eyebrow">Latest SEO score</p>
              <p className="client-seo-checklist__intro">{seoSnapshot.score} ({seoSnapshot.grade})</p>
              <p>On-site checks · {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(seoSnapshot.createdAt))}</p>
            </section>
          )}
          {rankSummary && rankSummary.tracked > 0 && (
            <section className="client-seo-checklist" aria-label="Keyword rankings summary">
              <p className="client-eyebrow">Keyword rankings</p>
              <p className="client-seo-checklist__intro">{rankSummary.top10} in top 10</p>
              <p>{rankSummary.tracked} tracked keywords{rankSummary.averagePosition !== null ? ` · avg position ${rankSummary.averagePosition}` : ""} (Google Search Console)</p>
            </section>
          )}
          <ThemePreview site={site} theme={theme} />
        </aside>
      </div>
    </div>
  );
}
