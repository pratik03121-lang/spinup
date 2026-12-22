import type { SeoReport, ReportArea } from "@/lib/sites/seo-report";
import type { Site } from "@/lib/sites/types";
import { planFor } from "@/lib/sites/plans";

const areaLabels: Record<ReportArea, string> = {
  "on-page": "On-page",
  local: "Local SEO",
  technical: "Technical",
  geo: "GEO / answer engines",
  "off-page": "Off-page",
};

function severityClass(severity: "high" | "medium" | "low") {
  return `client-severity client-severity--${severity}`;
}

export function ClientSeoReport({ report, site }: { report: SeoReport; site: Site }) {
  const plan = planFor(site);
  const latestCompetitorResearch = [...(site.offPage?.competitors ?? [])]
    .sort((left, right) => Date.parse(right.checkedAt) - Date.parse(left.checkedAt))[0];
  const findingTotal = report.findings.length;
  const indexablePages = report.pages.filter((page) => page.indexable).length;
  const areas = (["on-page", "local", "technical", "geo", "off-page"] as ReportArea[])
    .map((area) => ({ area, findings: report.findings.filter((finding) => finding.area === area) }))
    .filter((group) => group.findings.length > 0);
  const areaCounts = (["on-page", "local", "technical", "geo", "off-page"] as ReportArea[])
    .map((area) => ({ area, count: report.findings.filter((finding) => finding.area === area).length }));
  const priorities = [
    { label: "High priority", severity: "high", count: report.counts.high },
    { label: "Medium priority", severity: "medium", count: report.counts.medium },
    { label: "Low priority", severity: "low", count: report.counts.low },
  ] as const;

  return (
    <div className="client-report">
      <header className="client-report-header">
        <div>
          <p className="client-eyebrow">SEO domain overview</p>
          <h1>{site.business.name}</h1>
          <p className="client-report-meta">
            {site.domains[0] ?? `/sites/${site.slug}`} <span>·</span> {site.status}
          </p>
        </div>
        <div className="client-report-generated">
          <span>Audit snapshot</span>
          <strong>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(report.generatedAt))} UTC</strong>
        </div>
      </header>

      <section className="client-report-overview" aria-label="SEO overview">
        <article className="client-report-panel client-health-panel">
          <div
            className="client-score-ring"
            role="meter"
            aria-label="Site health score"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={report.score}
            style={{ background: `conic-gradient(#315fc8 ${report.score}%, #e7ecf4 0)` }}
          >
            <div className="client-score-ring__center">
              <strong>{report.score}</strong>
              <span>out of 100</span>
            </div>
          </div>
          <div className="client-health-panel__body">
            <p className="client-eyebrow">Site health</p>
            <h2>Grade {report.grade}</h2>
            <p>Based on checks of this website's saved pages and settings. This is not a Google ranking or traffic estimate.</p>
            <div className="client-health-measure">
              <div><span>On-page checks</span><strong>{report.onPageScore}/100</strong></div>
              <div className="client-meter-track" aria-hidden="true">
                <span style={{ width: `${report.onPageScore}%` }} />
              </div>
            </div>
            {plan.offPageReport && (
              <div className="client-health-measure">
                <div>
                  <span>Off-page activity</span>
                  <strong>{report.offPage.total ? `${report.offPage.done}/${report.offPage.total} complete` : "Not tracked"}</strong>
                </div>
                <div className="client-meter-track" aria-hidden="true">
                  <span style={{ width: `${report.offPage.total ? (report.offPage.done / report.offPage.total) * 100 : 0}%` }} />
                </div>
              </div>
            )}
          </div>
        </article>

        <div className="client-report-metrics" aria-label="Key metrics">
          <article className="client-metric-card">
            <span>Pages audited</span>
            <strong>{report.pages.length}</strong>
            <small>Saved website pages</small>
          </article>
          <article className="client-metric-card">
            <span>Indexable pages</span>
            <strong>{indexablePages}<small>/{report.pages.length}</small></strong>
            <small>Based on page settings</small>
          </article>
          <article className="client-metric-card">
            <span>Open findings</span>
            <strong>{findingTotal}</strong>
            <small>Items identified by the audit</small>
          </article>
          <article className="client-metric-card client-metric-card--priority">
            <span>High priority</span>
            <strong>{report.counts.high}</strong>
            <small>Recommended to address first</small>
          </article>
        </div>
      </section>

      <section className="client-report-breakdown" aria-label="Finding breakdown">
        <section className="client-report-panel">
          <div className="client-report-panel__head">
            <div>
              <h2>Findings by area</h2>
              <p>Distribution of checks that need attention.</p>
            </div>
            <span>{findingTotal} total</span>
          </div>
          <div className="client-breakdown-list">
            {areaCounts.map(({ area, count }) => (
              <div className="client-breakdown-row" key={area}>
                <div><span>{areaLabels[area]}</span><strong>{count}</strong></div>
                <div className="client-meter-track" aria-hidden="true">
                  <span
                    className={`client-meter-fill client-meter-fill--${area}`}
                    style={{ width: `${findingTotal ? (count / findingTotal) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="client-report-panel">
          <div className="client-report-panel__head">
            <div>
              <h2>Priority overview</h2>
              <p>Resolve high-priority findings first.</p>
            </div>
            <span>{findingTotal} total</span>
          </div>
          <div className="client-breakdown-list">
            {priorities.map(({ label, severity, count }) => (
              <div className="client-breakdown-row" key={severity}>
                <div><span>{label}</span><strong>{count}</strong></div>
                <div className="client-meter-track" aria-hidden="true">
                  <span
                    className={`client-meter-fill client-meter-fill--${severity}`}
                    style={{ width: `${findingTotal ? (count / findingTotal) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </section>

      <section className="client-report-panel client-data-availability">
        <div>
          <p className="client-eyebrow">Search visibility data</p>
          <h2>{latestCompetitorResearch ? "External backlink snapshot available" : "External metrics are not connected"}</h2>
          <p>This report checks saved website data and admin-recorded activity. Organic traffic, keyword positions and paid search are not connected. Competitor backlinks appear only when an admin imports a CSV or checks a backlink index; these are not links to your own site and do not guarantee complete web coverage.</p>
          {latestCompetitorResearch && (
            <p>
              Latest competitor snapshot: <strong>{latestCompetitorResearch.domain}</strong> ·
              {" "}{latestCompetitorResearch.backlinks.length}
              {latestCompetitorResearch.total === null ? " links loaded" : ` of ${latestCompetitorResearch.total} indexed links`}
              {" "}· {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(latestCompetitorResearch.checkedAt))} UTC
            </p>
          )}
        </div>
        <div className="client-data-tags" aria-label="Unavailable external metrics">
          <span>Organic traffic <strong>Not available</strong></span>
          <span>Keyword rankings <strong>Not available</strong></span>
          <span>Competitor backlinks <strong>{latestCompetitorResearch ? "Snapshot loaded" : "Not available"}</strong></span>
        </div>
      </section>

      <section className="client-report-panel">
        <div className="client-report-panel__head">
          <div>
            <h2>Page-level SEO</h2>
            <p>Metadata, indexability, and audit score for each saved page.</p>
          </div>
          <span>{report.pages.length} pages</span>
        </div>
        <div className="client-report-table-wrap">
          <table className="client-report-table">
            <thead>
              <tr><th>Page</th><th>Title length</th><th>Description length</th><th>Indexability</th><th>Issues</th><th>Score</th></tr>
            </thead>
            <tbody>
              {report.pages.map((page) => (
                <tr key={page.id}>
                  <td><strong>{page.title}</strong><span>{page.slug === "home" ? "/" : `/${page.slug}`}</span></td>
                  <td>{page.titleLength} chars</td>
                  <td>{page.descriptionLength} chars</td>
                  <td>{page.indexable ? "Indexable" : "Noindex"}</td>
                  <td>{page.issues.length}</td>
                  <td><strong className="client-page-score">{page.score}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="client-report-panel">
        <div className="client-report-panel__head">
          <div>
            <h2>Recommended actions</h2>
            <p>Resolve these items in priority order to improve the audited site setup.</p>
          </div>
          <span>{findingTotal} total</span>
        </div>
        {areas.length === 0 ? (
          <p className="client-report-empty">No findings from the available checks.</p>
        ) : (
          <div className="client-findings">
            {areas.map((group) => (
              <section key={group.area} className="client-findings-group">
                <h3>{areaLabels[group.area]} <span>{group.findings.length}</span></h3>
                <ul>
                  {group.findings.map((finding) => (
                    <li key={finding.id}>
                      <div className="client-finding-title">
                        <strong>{finding.title}</strong>
                        <span className={severityClass(finding.severity)}>{finding.severity}</span>
                      </div>
                      {finding.pageTitle && <span className="client-finding-page">{finding.pageTitle}</span>}
                      <p>{finding.detail}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </section>

      {plan.offPageReport && (
        <section className="client-report-panel">
          <div className="client-report-panel__head">
            <div>
              <h2>Off-page activity</h2>
              <p>Progress recorded for off-site SEO work.</p>
            </div>
            <span>{report.offPage.total ? `${report.offPage.done}/${report.offPage.total} complete` : "No activities logged"}</span>
          </div>
          <div className="client-coverage">
            {report.offPage.coverage.map((entry) => (
              <div key={entry.type}>
                <strong>{entry.label}</strong>
                <span>{entry.total ? `${entry.done} of ${entry.total} complete` : "No activity logged"}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
