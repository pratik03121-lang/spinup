import Link from "next/link";
import type { Site, Theme } from "@/lib/sites/types";
import { PREFLIGHT_GROUPS, preflightSite, type PreflightIssue } from "@/lib/sites/preflight";

const TAB_LABELS: Record<PreflightIssue["tab"], string> = {
  settings: "Settings",
  business: "Business",
  pages: "Pages",
  seo: "SEO, AI, GEO & AEO",
  forms: "Forms & inbox",
  deployment: "Deployment & Export",
  theme: "Design",
};

/**
 * Read-only publish readiness panel for the site editor. The same report
 * gates the server-side publish transition; this view never mutates.
 */
export function PublishChecklist({ site, theme }: { site: Site; theme?: Theme }) {
  const report = preflightSite(site, theme);
  const published = site.status === "published";
  return (
    <section className="admin-panel" aria-label="Publish checklist" style={{ marginBottom: "1rem" }}>
      <div className="admin-panel__head">
        <div>
          <h2>Publish checklist</h2>
          <p>
            {published
              ? "This site is already published. The checklist below is advisory — it never blocks further edits."
              : report.ok
                ? "No blockers. Warnings below are recommendations and will not stop publishing."
                : `${report.blockers.length} blocker(s) must be fixed before this site can be published. Saving drafts is never blocked.`}
          </p>
        </div>
        <span className={`admin-pill ${report.ok ? "admin-pill--published" : "admin-pill--draft"}`}>
          {report.blockers.length} blockers · {report.warnings.length} warnings
        </span>
      </div>
      {report.checks.length === 0 ? (
        <p role="status">No issues found.</p>
      ) : (
        PREFLIGHT_GROUPS.map((group) => {
          const items = report.checks.filter((issue) => issue.group === group);
          if (!items.length) return null;
          return (
            <div key={group}>
              <h3>{group}</h3>
              <ul className="admin-page-list">
                {items.map((issue, index) => (
                  <li key={`${issue.code}-${index}`} className="admin-page-row">
                    <div>
                      <span className={`admin-pill ${issue.severity === "blocker" ? "admin-pill--draft" : "admin-pill--published"}`}>
                        {issue.severity === "blocker" ? "Blocker" : "Warning"}
                      </span>{" "}
                      {issue.message}
                      {issue.field && <small> · {issue.field}</small>}{" "}
                      <Link className="admin-text-link" href={`?tab=${issue.tab}`}>Fix in {TAB_LABELS[issue.tab]} ↗</Link>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })
      )}
      {site.plan === "growth" || site.plan === "pro" ? (
        <p>
          <small>Growth/Pro publishing also requires the Deployment &amp; Export approval steps.</small>
        </p>
      ) : null}
    </section>
  );
}
