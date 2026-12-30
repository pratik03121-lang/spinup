import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { getSite } from "@/lib/sites/store";
import { listWebhookDeliveries, listWebhookEndpoints } from "@/lib/integrations/webhooks";
import { deleteWebhookEndpointAction, saveWebhookEndpointAction, testWebhookEndpointAction } from "@/app/admin/integration-actions";

export const dynamic = "force-dynamic";

export default async function SiteIntegrationsPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const site = await getSite(id);
  if (!site) notFound();
  const [endpoints, deliveries] = await Promise.all([listWebhookEndpoints(site.id), listWebhookDeliveries(site.id, 20)]);

  return (
    <div className="admin-page">
      <div className="admin-crumbs"><Link href="/admin/sites">Sites</Link><span>/</span><Link href={`/admin/sites/${site.id}`}>{site.business.name}</Link><span>/</span><span>Integrations</span></div>
      <header className="admin-site-head"><div className="admin-site-head__main"><div className="admin-site-head__title"><h1>Integrations &amp; automation</h1></div><div className="admin-site-head__meta"><span>{site.business.name}</span><span>Outbound webhooks</span></div></div></header>

      <section className="admin-panel">
        <h2>Add webhook endpoint</h2>
        <p>Send site events to Zapier, Make, Slack webhooks, or your own API. Payloads are signed with HMAC-SHA256 (<code>x-spinup-signature</code>).</p>
        <form action={saveWebhookEndpointAction} className="admin-form-grid">
          <input type="hidden" name="siteId" value={site.id} />
          <label className="admin-field"><span>Endpoint URL</span><input name="url" type="url" placeholder="https://example.com/webhook" required /></label>
          <label className="admin-field"><span>Events (comma separated)</span><input name="events" defaultValue="lead.created" /></label>
          <label className="admin-field"><span>Enabled</span><input name="enabled" type="checkbox" defaultChecked /></label>
          <div className="admin-actions"><button className="admin-button admin-button--primary" type="submit">Save endpoint</button></div>
        </form>
        <form action={testWebhookEndpointAction} style={{ marginTop: 12 }}>
          <input type="hidden" name="siteId" value={site.id} />
          <button className="admin-button" type="submit">Send test lead.created event</button>
        </form>
      </section>

      <section className="admin-panel">
        <h2>Configured endpoints</h2>
        <table className="admin-table"><thead><tr><th>URL</th><th>Events</th><th>Status</th><th>Secret</th><th></th></tr></thead>
          <tbody>{endpoints.length ? endpoints.map((e) => <tr key={e.id}><td style={{wordBreak:"break-word"}}>{e.url}</td><td>{e.events.join(", ")}</td><td>{e.enabled ? "Enabled" : "Disabled"}</td><td><code style={{fontSize:12}}>{e.secret.slice(0,8)}?</code></td><td><form action={deleteWebhookEndpointAction}><input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="id" value={e.id} /><button className="admin-button admin-button--danger" type="submit">Delete</button></form></td></tr>) : <tr><td colSpan={5}>No endpoints configured.</td></tr>}</tbody></table>
      </section>

      <section className="admin-panel">
        <h2>Recent deliveries</h2>
        <table className="admin-table"><thead><tr><th>Time</th><th>Event</th><th>Status</th><th>Attempts</th><th>Result</th></tr></thead>
          <tbody>{deliveries.length ? deliveries.map((d) => <tr key={d.id}><td>{new Date(d.createdAt).toLocaleString()}</td><td>{d.event}</td><td>{d.status}</td><td>{d.attempts}</td><td>{d.lastStatusCode ? `HTTP ${d.lastStatusCode}` : (d.lastError || "?")}</td></tr>) : <tr><td colSpan={5}>No deliveries yet.</td></tr>}</tbody></table>
      </section>
    </div>
  );
}
