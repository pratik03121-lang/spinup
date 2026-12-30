import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { getSite } from "@/lib/sites/store";
import { listReviewRequests, listReviewRecords } from "@/lib/reviews/store";
import { createReviewRequestAction, importReviewAction, updateReviewStatusAction } from "@/app/admin/review-actions";

export const dynamic = "force-dynamic";

export default async function SiteReviewsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const site = await getSite(id);
  if (!site) notFound();
  const [requests, records] = await Promise.all([listReviewRequests(site.id), listReviewRecords(site.id)]);
  const createdLink = typeof sp.link === "string" ? sp.link : null;
  const msg = typeof sp.error === "string" ? sp.error : typeof sp.created === "string" ? "Review request created." : typeof sp.imported === "string" ? "Review imported." : typeof sp.updated === "string" ? "Review updated." : null;
  const profiles = site.business.reviews || [];

  return (
    <div className="admin-page">
      <div className="admin-crumbs"><Link href="/admin/sites">Sites</Link><span>/</span><Link href={`/admin/sites/${site.id}`}>{site.business.name}</Link><span>/</span><span>Reviews</span></div>
      <header className="admin-site-head"><div className="admin-site-head__main"><div className="admin-site-head__title"><h1>Reviews & reputation</h1></div><div className="admin-site-head__meta"><span>{records.length} reviews</span><span>{requests.length} requests</span></div></div></header>
      {msg && <p className="admin-note">{msg}</p>}
      {createdLink && <section className="admin-panel"><h2>Tracked review link</h2><p>Share this link or convert it to a QR code. Opens are tracked before redirecting to the real review profile.</p><p><a href={createdLink}>{createdLink}</a></p></section>}

      <section className="admin-panel">
        <h2>Create review request</h2>
        <form action={createReviewRequestAction} className="admin-form-grid">
          <input type="hidden" name="siteId" value={site.id} />
          <label className="admin-field"><span>Review profile URL</span>
            <input name="profileUrl" list="review-profiles" placeholder="https://g.page/r/..." required />
            <datalist id="review-profiles">{profiles.map((p) => <option key={p.url} value={p.url}>{p.platform} - {p.label}</option>)}</datalist>
          </label>
          <label className="admin-field"><span>Recipient name (optional)</span><input name="recipientName" maxLength={200} /></label>
          <label className="admin-field"><span>Notes (internal)</span><input name="notes" maxLength={1000} /></label>
          <div className="admin-actions"><button className="admin-button admin-button--primary" type="submit">Create tracked link</button></div>
        </form>
        <p className="admin-hint">Profiles from site business data: {profiles.length ? profiles.map((p) => `${p.platform}: ${p.label}`).join(" | ") : "No review profiles configured yet. Add them in Business details."}</p>
      </section>

      <section className="admin-panel">
        <h2>Manual verified review import</h2>
        <form action={importReviewAction} className="admin-form-grid">
          <input type="hidden" name="siteId" value={site.id} />
          <label className="admin-field"><span>Author</span><input name="author" required maxLength={200} /></label>
          <label className="admin-field"><span>Rating (1-5)</span><input name="rating" type="number" min={1} max={5} defaultValue={5} /></label>
          <label className="admin-field"><span>Published date</span><input name="publishedAt" type="date" /></label>
          <label className="admin-field"><span>Source URL</span><input name="profileUrl" placeholder="https://..." /></label>
          <label className="admin-field admin-field--full"><span>Review text</span><textarea name="body" rows={3} maxLength={5000} /></label>
          <div className="admin-actions"><button className="admin-button" type="submit">Import review</button></div>
        </form>
      </section>

      <div className="admin-columns">
        <section className="admin-panel"><h2>Review requests</h2><table className="admin-table"><thead><tr><th>Created</th><th>Channel</th><th>Status</th><th>Opened</th><th>Recipient</th></tr></thead><tbody>{requests.length ? requests.map((r) => <tr key={r.id}><td>{new Date(r.createdAt).toLocaleString()}</td><td>{r.channel}</td><td>{r.status}</td><td>{r.openedAt ? new Date(r.openedAt).toLocaleString() : "—"}</td><td>{r.recipientName || "—"}</td></tr>) : <tr><td colSpan={5}>No requests yet.</td></tr>}</tbody></table></section>
        <section className="admin-panel"><h2>Reviews inbox</h2><table className="admin-table"><thead><tr><th>Date</th><th>Author</th><th>Rating</th><th>Sentiment</th><th>Status</th><th>Action</th></tr></thead><tbody>{records.length ? records.map((r) => <tr key={r.id}><td>{new Date(r.publishedAt || r.fetchedAt).toLocaleDateString()}</td><td>{r.author || "—"}</td><td>{r.rating}</td><td>{r.sentiment}</td><td>{r.status}</td><td><form action={updateReviewStatusAction}><input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="id" value={r.id} /><select name="status" defaultValue={r.status}><option value="new">new</option><option value="needs_response">needs_response</option><option value="responded">responded</option><option value="escalated">escalated</option><option value="hidden">hidden</option></select><button className="admin-button" type="submit">Save</button></form></td></tr>) : <tr><td colSpan={6}>No reviews yet.</td></tr>}</tbody></table></section>
      </div>
    </div>
  );
}
