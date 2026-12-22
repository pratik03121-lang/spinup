"use client";

import { useActionState } from "react";
import {
  addOffPageActivityAction,
  removeOffPageActivityAction,
  setOffPageStatusAction,
  type ActionState,
} from "@/app/admin/actions";
import { planFor } from "@/lib/sites/plans";
import { offPageLabels, reportToCsv, type ReportArea, type SeoReport } from "@/lib/sites/seo-report";
import { offPageStatuses, offPageTypes, type Site } from "@/lib/sites/types";
import { AdminField, FormStatus, SubmitButton } from "./fields";
import { ConfirmSubmit } from "./confirm-submit";
import { CompetitorResearchPanel } from "./competitor-research";

const initial: ActionState = { ok: false };

const areaLabels: Record<ReportArea, string> = {
  "on-page": "On-page",
  local: "Local SEO",
  technical: "Technical",
  geo: "GEO / answer engines",
  "off-page": "Off-page",
};

function scoreClass(score: number) {
  if (score >= 80) return "is-good";
  if (score >= 60) return "is-mid";
  return "is-low";
}

function downloadCsv(report: SeoReport, site: Site) {
  const csv = reportToCsv(report, site);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${site.slug}-seo-report-${report.generatedAt.slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function ActivityForm({ siteId }: { siteId: string }) {
  const [state, action] = useActionState(addOffPageActivityAction, initial);
  return (
    <form action={action} className="admin-form admin-report__activity-form">
      <input type="hidden" name="siteId" value={siteId} />
      <div className="admin-form__grid">
        <AdminField label="Activity type">
          <select className="admin-input" name="type" defaultValue="google_business">
            {offPageTypes.map((type) => <option key={type} value={type}>{offPageLabels[type]}</option>)}
          </select>
        </AdminField>
        <AdminField label="Status">
          <select className="admin-input" name="status" defaultValue="planned">
            {offPageStatuses.map((status) => <option key={status} value={status}>{status.replace("_", " ")}</option>)}
          </select>
        </AdminField>
        <AdminField label="What was done or planned" wide>
          <input className="admin-input" name="title" required minLength={2} maxLength={160} placeholder="Claim and complete Google Business Profile" />
        </AdminField>
        <AdminField label="Verified URL" hint="Optional. Links to a real listing, mention or profile only.">
          <input className="admin-input" name="url" type="url" maxLength={2048} placeholder="https://" />
        </AdminField>
        <AdminField label="Date">
          <input className="admin-input" name="date" type="date" />
        </AdminField>
        <AdminField label="Notes" wide>
          <textarea className="admin-input admin-textarea" name="notes" rows={2} maxLength={1000} placeholder="Access, owner, follow-up or verification details." />
        </AdminField>
      </div>
      <div className="admin-form__footer">
        <FormStatus state={state} />
        <SubmitButton pendingLabel="Adding…">Add activity</SubmitButton>
      </div>
    </form>
  );
}

export function SeoReportView({ report, site }: { report: SeoReport; site: Site }) {
  const plan = planFor(site);
  const activities = site.offPage?.activities ?? [];
  const grouped = (["on-page", "local", "technical", "geo", "off-page"] as ReportArea[])
    .map((area) => ({ area, items: report.findings.filter((finding) => finding.area === area) }))
    .filter((group) => group.items.length > 0);

  return <div className="admin-form admin-report">
    <section className="admin-form__section">
      <div className="admin-form__head">
        <div>
          <h2>SEO report</h2>
          <p>Live checks from the saved site record. Competitor backlink rows come from an imported CSV or the Honeyb index and should be reviewed before outreach.</p>
        </div>
        <div className="admin-actions">
          <button type="button" className="admin-button" onClick={() => downloadCsv(report, site)}>Download CSV</button>
          <button type="button" className="admin-button" onClick={() => window.print()}>Print</button>
        </div>
      </div>
      <div className="admin-report__scores">
        <div className={`admin-report__score ${scoreClass(report.score)}`}>
          <strong>{report.score}</strong>
          <span>Overall · {report.grade}</span>
        </div>
        <div className={`admin-report__score ${scoreClass(report.onPageScore)}`}>
          <strong>{report.onPageScore}</strong>
          <span>On-page</span>
        </div>
        <div className={`admin-report__score ${plan.offPageReport ? scoreClass(report.offPageScore) : "is-muted"}`}>
          <strong>{plan.offPageReport ? report.offPageScore : "—"}</strong>
          <span>Off-page</span>
        </div>
        <div className="admin-report__score is-muted">
          <strong>{report.counts.high + report.counts.medium + report.counts.low}</strong>
          <span>Open findings</span>
        </div>
      </div>
      <p className="admin-hint">
        {site.business.name} · {site.status} · {plan.name} plan · generated {report.generatedAt.slice(0, 16).replace("T", " ")} UTC.
        {" "}Scores reflect the checks below only. They are not a Google ranking or traffic prediction.
      </p>
      <p className="admin-hint">
        High {report.counts.high} · Medium {report.counts.medium} · Low {report.counts.low}. Fix findings in
        {" "}<a className="admin-text-link" href="?tab=seo">SEO, AI &amp; GEO</a>, <a className="admin-text-link" href="?tab=business">Business</a> and <a className="admin-text-link" href="?tab=settings">Settings</a>.
      </p>
    </section>

    <section className="admin-form__section">
      <div className="admin-form__head"><h2>Page summary</h2><span>{report.pages.length} pages</span></div>
      <div className="admin-report__table-wrap">
        <table className="admin-report__table">
          <thead>
            <tr><th>Page</th><th>Title</th><th>Description</th><th>Index</th><th>Score</th><th>Checks</th></tr>
          </thead>
          <tbody>
            {report.pages.map((page) => <tr key={page.id}>
              <td><strong>{page.title}</strong><br /><span className="admin-hint">{page.slug}</span></td>
              <td className={page.titleLength >= 30 && page.titleLength <= 60 ? "" : "is-warning"}>{page.titleLength}</td>
              <td className={page.descriptionLength >= 100 && page.descriptionLength <= 160 ? "" : "is-warning"}>{page.descriptionLength}</td>
              <td>{page.indexable ? "Index" : "Noindex"}</td>
              <td className={page.score >= 80 ? "is-good" : page.score >= 60 ? "is-mid" : "is-low"}>{page.score}</td>
              <td>{page.issues.length ? page.issues.join(" · ") : "Passed"}</td>
            </tr>)}
          </tbody>
        </table>
      </div>
    </section>

    <section className="admin-form__section">
      <div className="admin-form__head"><h2>Findings</h2><span>{report.findings.length}</span></div>
      {grouped.length === 0 && <p className="admin-hint">No findings from the available checks.</p>}
      {grouped.map((group) => <details key={group.area} className="seo-details" open={group.items.some((item) => item.severity === "high")}>
        <summary>{areaLabels[group.area]} · {group.items.length}</summary>
        <ul className="admin-report__findings">
          {group.items.map((finding) => <li key={finding.id} className={`severity-${finding.severity}`}>
            <div>
              <strong>{finding.title}</strong>
              {finding.pageTitle && <span className="admin-pill admin-pill--draft">{finding.pageTitle}</span>}
            </div>
            <p>{finding.detail}</p>
          </li>)}
        </ul>
      </details>)}
    </section>

    <section className="admin-form__section">
      <div className="admin-form__head">
        <div>
          <h2>Off-page activity</h2>
          <p>Record verified work after launch. Do not add purchased links, fake reviews or unverified citations.</p>
        </div>
        <span>{plan.offPageReport ? `${report.offPage.done}/${report.offPage.total} complete` : "Not included"}</span>
      </div>

      {plan.offPageReport ? <>
        <div className="admin-report__coverage">
          {report.offPage.coverage.map((entry) => <div key={entry.type} className={entry.done > 0 ? "is-good" : entry.total > 0 ? "is-mid" : ""}>
            <strong>{entry.label}</strong>
            <span>{entry.done}/{entry.total || 0} done</span>
          </div>)}
        </div>

        {activities.length > 0 && <div className="admin-report__table-wrap">
          <table className="admin-report__table">
            <thead><tr><th>Activity</th><th>Date</th><th>Status</th><th>Notes</th><th /></tr></thead>
            <tbody>
              {activities.map((activity) => <tr key={activity.id}>
                <td>
                  <strong>{activity.title}</strong>
                  <br /><span className="admin-hint">{offPageLabels[activity.type]}</span>
                  {activity.url && <><br /><a className="admin-text-link" href={activity.url} target="_blank" rel="noopener noreferrer">Open link ↗</a></>}
                </td>
                <td>{activity.date || "—"}</td>
                <td>
                  <form action={setOffPageStatusAction} className="admin-report__status">
                    <input type="hidden" name="siteId" value={site.id} />
                    <input type="hidden" name="activityId" value={activity.id} />
                    <select className="admin-input" name="status" defaultValue={activity.status}>
                      {offPageStatuses.map((status) => <option key={status} value={status}>{status.replace("_", " ")}</option>)}
                    </select>
                    <button type="submit" className="admin-button admin-button--small">Save</button>
                  </form>
                </td>
                <td>{activity.notes || "—"}</td>
                <td>
                  <form action={removeOffPageActivityAction}>
                    <input type="hidden" name="siteId" value={site.id} />
                    <input type="hidden" name="activityId" value={activity.id} />
                    <ConfirmSubmit message={`Remove "${activity.title}" from the off-page record?`} className="admin-text-link">Remove</ConfirmSubmit>
                  </form>
                </td>
              </tr>)}
            </tbody>
          </table>
        </div>}

        <details className="seo-details" open={activities.length === 0}>
          <summary>Add off-page activity</summary>
          <ActivityForm siteId={site.id} />
        </details>
      </> : <p className="admin-hint">
        The {plan.name} plan returns the on-page report only. Change the plan under Settings to log Google Business Profile work,
        citations, backlinks, social profiles and directory submissions.
      </p>}
    </section>
    {plan.offPageReport && <CompetitorResearchPanel site={site} />}
  </div>;
}
