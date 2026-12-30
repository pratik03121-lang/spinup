import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { getSite } from "@/lib/sites/store";
import { getListingConnection, listListingFieldStates, listListingSyncRuns } from "@/lib/listings/store";
import { saveListingConnectionAction, checkListingAction, disconnectListingAction, pushListingAction, pullListingAction } from "@/app/admin/listing-actions";

export const dynamic = "force-dynamic";

export default async function SiteListingsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const site = await getSite(id);
  if (!site) notFound();
  const [conn, states, runs] = await Promise.all([getListingConnection(site.id), listListingFieldStates(site.id), listListingSyncRuns(site.id)]);
  const msg = typeof sp.error === "string" ? sp.error : typeof sp.saved === "string" ? "Listing connection saved." : typeof sp.checked === "string" ? "Listing fields checked." : typeof sp.disconnected === "string" ? "Listing disconnected." : null;
  return (
    <div className="admin-page">
      <div className="admin-crumbs"><Link href="/admin/sites">Sites</Link><span>/</span><Link href={`/admin/sites/${site.id}`}>{site.business.name}</Link><span>/</span><span>Listings</span></div>
      <header className="admin-site-head"><div className="admin-site-head__main"><div className="admin-site-head__title"><h1>Google Business Profile & listings</h1></div><div className="admin-site-head__meta"><span>Status: {conn?.status ?? "disconnected"}</span><span>Last sync: {conn?.lastSyncAt ? new Date(conn.lastSyncAt).toLocaleString() : "Never"}</span></div></div></header>
      {msg && <p className="admin-note">{msg}</p>}
      {conn?.lastError && <p className="admin-note admin-note--error">{conn.lastError}</p>}
      <section className="admin-panel">
        <h2>Connection</h2>
        <p>Store the verified GBP location mapping for this site. Live GBP API read/write requires approved Google Business Profile API access and OAuth configuration.</p>
        <form action={saveListingConnectionAction} className="admin-form-grid">
          <input type="hidden" name="siteId" value={site.id} />
          <label className="admin-field"><span>Google account ID (optional)</span><input name="googleAccountId" defaultValue={conn?.googleAccountId ?? ""} /></label>
          <label className="admin-field"><span>GBP location resource/name</span><input name="locationName" defaultValue={conn?.locationName ?? ""} placeholder="locations/123456789" /></label>
          <label className="admin-field"><span>Location title</span><input name="locationTitle" defaultValue={conn?.locationTitle ?? ""} placeholder={site.business.name} /></label>
          <div className="admin-actions"><button className="admin-button admin-button--primary" type="submit">Save connection</button></div>
        </form>
        <div className="admin-actions" style={{ marginTop: 12 }}>
          <form action={checkListingAction}><input type="hidden" name="siteId" value={site.id} /><button className="admin-button" type="submit">Check/diff fields</button></form>
          <form action={pullListingAction}><input type="hidden" name="siteId" value={site.id} /><button className="admin-button" type="submit">Pull from GBP</button></form>
          <form action={pushListingAction}><input type="hidden" name="siteId" value={site.id} /><button className="admin-button" type="submit">Push to GBP</button></form>
          <form action={disconnectListingAction}><input type="hidden" name="siteId" value={site.id} /><button className="admin-button admin-button--danger" type="submit">Disconnect</button></form>
        </div>
      </section>

      <section className="admin-panel">
        <h2>Field diff</h2>
        <table className="admin-table"><thead><tr><th>Field</th><th>SPINUP value</th><th>GBP value</th><th>Status</th><th>Checked</th></tr></thead>
          <tbody>{states.length ? states.map((s) => <tr key={s.field}><td>{s.field}</td><td style={{whiteSpace:"pre-wrap"}}>{s.localValue || "—"}</td><td style={{whiteSpace:"pre-wrap"}}>{s.remoteValue || "—"}</td><td>{s.status}</td><td>{new Date(s.lastCheckedAt).toLocaleString()}</td></tr>) : <tr><td colSpan={5}>No diff yet. Run “Check/diff fields”.</td></tr>}</tbody></table>
      </section>

      <section className="admin-panel">
        <h2>Sync history</h2>
        <table className="admin-table"><thead><tr><th>Time</th><th>Direction</th><th>Result</th><th>Changes / error</th></tr></thead>
          <tbody>{runs.length ? runs.map((r) => <tr key={r.id}><td>{new Date(r.startedAt).toLocaleString()}</td><td>{r.direction}</td><td>{r.result}</td><td>{r.error || r.changes.join(", ") || "—"}</td></tr>) : <tr><td colSpan={4}>No sync runs yet.</td></tr>}</tbody></table>
      </section>
    </div>
  );
}
