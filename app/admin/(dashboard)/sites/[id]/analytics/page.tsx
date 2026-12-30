import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { getSite } from "@/lib/sites/store";
import { getAnalyticsDashboard } from "@/lib/analytics/dashboard";
import { saveAnalyticsConfigAction, connectGoogleAnalyticsAction, disconnectGoogleAnalyticsAction, syncAnalyticsNowAction } from "@/app/admin/analytics-actions";

export const dynamic = "force-dynamic";

export default async function SiteAnalyticsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const site = await getSite(id);
  if (!site) notFound();
  const data = await getAnalyticsDashboard(site.id, 28);
  const conn = data.connection;
  const msg = typeof sp.error === "string" ? sp.error : typeof sp.saved === "string" ? "Analytics settings saved." : typeof sp.connected === "string" ? "Google account connected." : typeof sp.synced === "string" ? "Sync completed." : typeof sp.disconnected === "string" ? "Google account disconnected." : null;

  return (
    <div className="admin-page">
      <div className="admin-crumbs"><Link href="/admin/sites">Sites</Link><span>/</span><Link href={`/admin/sites/${site.id}`}>{site.business.name}</Link><span>/</span><span>Analytics</span></div>
      <header className="admin-site-head"><div className="admin-site-head__main"><div className="admin-site-head__title"><h1>Analytics & attribution</h1></div><div className="admin-site-head__meta"><span>{site.business.name}</span><span>Last sync: {conn?.lastSyncAt ? new Date(conn.lastSyncAt).toLocaleString() : "Never"}</span><span>Status: {conn?.status ?? "not_connected"}</span></div></div></header>
      {msg && <p className="admin-note">{msg}</p>}
      {conn?.lastError && <p className="admin-note admin-note--error">Last error: {conn.lastError}</p>}

      <section className="admin-panel">
        <h2>Connection</h2>
        <p>Connect Google for GA4/GSC reporting. Lead/form conversions are tracked server-side regardless of ad blockers.</p>
        <form action={saveAnalyticsConfigAction} className="admin-form-grid">
          <input type="hidden" name="siteId" value={site.id} />
          <label className="admin-field"><span>GA4 Property ID</span><input name="ga4PropertyId" defaultValue={conn?.ga4PropertyId ?? ""} placeholder="123456789" /></label>
          <label className="admin-field"><span>Search Console site URL</span><input name="gscSiteUrl" defaultValue={conn?.gscSiteUrl ?? ""} placeholder="sc-domain:example.com or https://example.com/" /></label>
          <div className="admin-actions"><button className="admin-button admin-button--primary" type="submit">Save settings</button></div>
        </form>
        <div className="admin-actions" style={{ marginTop: 12 }}>
          <form action={connectGoogleAnalyticsAction}><input type="hidden" name="siteId" value={site.id} /><button className="admin-button" type="submit">Connect Google</button></form>
          <form action={syncAnalyticsNowAction}><input type="hidden" name="siteId" value={site.id} /><button className="admin-button" type="submit">Sync now</button></form>
          <form action={disconnectGoogleAnalyticsAction}><input type="hidden" name="siteId" value={site.id} /><button className="admin-button admin-button--danger" type="submit">Disconnect</button></form>
        </div>
        <p className="admin-hint">OAuth token: {data.hasToken ? "Connected" : "Not connected"}. GA4/GSC API data appears after connect + sync. If blocked by ad blockers, server-side leads still count.</p>
      </section>

      <section className="admin-panel">
        <h2>KPIs (last {data.days} days)</h2>
        <div className="admin-stats-grid">
          <div className="admin-stat"><span>Users</span><strong>{data.totals.users}</strong></div>
          <div className="admin-stat"><span>Sessions</span><strong>{data.totals.sessions}</strong></div>
          <div className="admin-stat"><span>Leads (server-side)</span><strong>{data.leadTotals.total}</strong></div>
          <div className="admin-stat"><span>Phone clicks</span><strong>{data.leadTotals.phoneClicks}</strong></div>
          <div className="admin-stat"><span>Direction clicks</span><strong>{data.leadTotals.directionClicks}</strong></div>
          <div className="admin-stat"><span>GSC clicks</span><strong>{data.totals.gscClicks}</strong></div>
          <div className="admin-stat"><span>GSC impressions</span><strong>{data.totals.gscImpressions}</strong></div>
          <div className="admin-stat"><span>Conversions (GA4)</span><strong>{data.totals.conversions}</strong></div>
        </div>
      </section>

      <div className="admin-columns">
        <section className="admin-panel"><h2>Top channels</h2><table className="admin-table"><thead><tr><th>Channel</th><th>Sessions</th><th>Users</th></tr></thead><tbody>{data.topChannels.length ? data.topChannels.map((r: any) => <tr key={r.channel}><td>{r.channel}</td><td>{r.sessions}</td><td>{r.users}</td></tr>) : <tr><td colSpan={3}>No GA4 snapshot data yet.</td></tr>}</tbody></table></section>
        <section className="admin-panel"><h2>Top landing pages</h2><table className="admin-table"><thead><tr><th>Path</th><th>Sessions</th><th>Users</th></tr></thead><tbody>{data.topLandingPages.length ? data.topLandingPages.map((r: any) => <tr key={r.path}><td>{r.path}</td><td>{r.sessions}</td><td>{r.users}</td></tr>) : <tr><td colSpan={3}>No GA4 snapshot data yet.</td></tr>}</tbody></table></section>
      </div>

      <div className="admin-columns">
        <section className="admin-panel"><h2>Event breakdown</h2><table className="admin-table"><thead><tr><th>Event</th><th>Count</th></tr></thead><tbody>{Object.keys(data.eventTotals).length ? Object.entries(data.eventTotals).map(([k, v]) => <tr key={k}><td>{k}</td><td>{v as number}</td></tr>) : <tr><td colSpan={2}>No event data yet.</td></tr>}</tbody></table></section>
        <section className="admin-panel"><h2>Top Search Console queries</h2><table className="admin-table"><thead><tr><th>Query</th><th>Clicks</th><th>Impressions</th></tr></thead><tbody>{data.topQueries.length ? data.topQueries.map((r: any) => <tr key={r.query}><td>{r.query}</td><td>{r.clicks}</td><td>{r.impressions}</td></tr>) : <tr><td colSpan={3}>No GSC snapshot data yet.</td></tr>}</tbody></table></section>
      </div>

      <section className="admin-panel">
        <h2>Recent attributed leads (server-side)</h2>
        <table className="admin-table"><thead><tr><th>Date</th><th>Kind</th><th>Page</th><th>Source/Medium</th><th>Campaign</th><th>Landing</th></tr></thead>
          <tbody>{data.attributedLeads.length ? data.attributedLeads.map((l: any) => <tr key={l.id}><td>{new Date(l.createdAt || l.created).toLocaleString()}</td><td>{l.kind}</td><td>{l.sourcePage || l.page}</td><td>{[l.attribution?.utmSource, l.attribution?.utmMedium].filter(Boolean).join(" / ") || "—"}</td><td>{l.attribution?.utmCampaign || "—"}</td><td>{l.attribution?.landingPath || "—"}</td></tr>) : <tr><td colSpan={6}>No leads in this period.</td></tr>}</tbody></table>
      </section>
    </div>
  );
}
