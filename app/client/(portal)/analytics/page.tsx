import { notFound } from "next/navigation";
import { requireClient } from "@/lib/client/auth";
import { getSite } from "@/lib/sites/store";
import { getAnalyticsDashboard } from "@/lib/analytics/dashboard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analytics" };

export default async function ClientAnalyticsPage() {
  const session = await requireClient();
  const site = await getSite(session.siteId);
  if (!site) notFound();
  const data = await getAnalyticsDashboard(site.id, 28);
  const conn = data.connection;

  return (
    <div className="client-page">
      <header className="client-page__head">
        <p className="client-eyebrow">Growth & measurement</p>
        <h1>Analytics & attribution</h1>
        <p>Performance for your site. Traffic/reporting data appears after Google is connected by your administrator.</p>
      </header>

      <section className="client-panel">
        <h2>Connection status</h2>
        <p>Google reporting: <strong>{conn?.status ?? "not_connected"}</strong>{conn?.lastSyncAt ? ` · Last sync ${new Date(conn.lastSyncAt).toLocaleString()}` : ""}</p>
        <p className="client-muted">Lead and form conversions below are tracked server-side and remain accurate even when ad blockers prevent analytics scripts.</p>
      </section>

      <section className="client-panel">
        <h2>KPIs (last {data.days} days)</h2>
        <div className="client-stats-grid">
          <div className="client-stat"><span>Users</span><strong>{data.totals.users}</strong></div>
          <div className="client-stat"><span>Sessions</span><strong>{data.totals.sessions}</strong></div>
          <div className="client-stat"><span>Leads</span><strong>{data.leadTotals.total}</strong></div>
          <div className="client-stat"><span>Phone clicks</span><strong>{data.leadTotals.phoneClicks}</strong></div>
          <div className="client-stat"><span>Direction clicks</span><strong>{data.leadTotals.directionClicks}</strong></div>
          <div className="client-stat"><span>Search clicks</span><strong>{data.totals.gscClicks}</strong></div>
        </div>
      </section>

      <section className="client-panel">
        <h2>Top landing pages</h2>
        <table className="client-table"><thead><tr><th>Path</th><th>Sessions</th><th>Users</th></tr></thead><tbody>{data.topLandingPages.length ? data.topLandingPages.map((r: any) => <tr key={r.path}><td>{r.path}</td><td>{r.sessions}</td><td>{r.users}</td></tr>) : <tr><td colSpan={3}>No reporting data yet.</td></tr>}</tbody></table>
      </section>

      <section className="client-panel">
        <h2>Top search queries</h2>
        <table className="client-table"><thead><tr><th>Query</th><th>Clicks</th><th>Impressions</th></tr></thead><tbody>{data.topQueries.length ? data.topQueries.map((r: any) => <tr key={r.query}><td>{r.query}</td><td>{r.clicks}</td><td>{r.impressions}</td></tr>) : <tr><td colSpan={3}>No Search Console data yet.</td></tr>}</tbody></table>
      </section>

      <section className="client-panel">
        <h2>Recent attributed leads</h2>
        <table className="client-table"><thead><tr><th>Date</th><th>Kind</th><th>Page</th><th>Source</th><th>Campaign</th></tr></thead>
          <tbody>{data.attributedLeads.length ? data.attributedLeads.map((l: any) => <tr key={l.id}><td>{new Date(l.createdAt || l.created).toLocaleString()}</td><td>{l.kind}</td><td>{l.sourcePage || l.page}</td><td>{[l.attribution?.utmSource, l.attribution?.utmMedium].filter(Boolean).join(" / ") || "—"}</td><td>{l.attribution?.utmCampaign || "—"}</td></tr>) : <tr><td colSpan={5}>No leads in this period.</td></tr>}</tbody></table>
      </section>
    </div>
  );
}
