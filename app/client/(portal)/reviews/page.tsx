import { notFound } from "next/navigation";
import { requireClient } from "@/lib/client/auth";
import { getSite } from "@/lib/sites/store";
import { listReviewRequests, listReviewRecords } from "@/lib/reviews/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reviews" };

export default async function ClientReviewsPage() {
  const session = await requireClient();
  const site = await getSite(session.siteId);
  if (!site) notFound();
  const [requests, records] = await Promise.all([listReviewRequests(site.id), listReviewRecords(site.id)]);
  const profiles = site.business.reviews || [];
  return (
    <div className="client-page">
      <header className="client-page__head">
        <p className="client-eyebrow">Growth & measurement</p>
        <h1>Reviews & reputation</h1>
        <p>Track review requests and imported verified reviews for your business.</p>
      </header>

      <section className="client-panel">
        <h2>Review profiles</h2>
        {profiles.length ? <ul>{profiles.map((p) => <li key={p.url}><a href={p.url} target="_blank" rel="noreferrer">{p.platform}: {p.label}</a></li>)}</ul> : <p className="client-muted">No review profiles configured yet.</p>}
      </section>

      <section className="client-panel">
        <h2>Request history</h2>
        <table className="client-table"><thead><tr><th>Created</th><th>Channel</th><th>Status</th><th>Opened</th></tr></thead><tbody>{requests.length ? requests.map((r) => <tr key={r.id}><td>{new Date(r.createdAt).toLocaleString()}</td><td>{r.channel}</td><td>{r.status}</td><td>{r.openedAt ? new Date(r.openedAt).toLocaleString() : "—"}</td></tr>) : <tr><td colSpan={4}>No review requests yet.</td></tr>}</tbody></table>
      </section>

      <section className="client-panel">
        <h2>Reviews</h2>
        <table className="client-table"><thead><tr><th>Date</th><th>Author</th><th>Rating</th><th>Sentiment</th><th>Status</th></tr></thead><tbody>{records.length ? records.map((r) => <tr key={r.id}><td>{new Date(r.publishedAt || r.fetchedAt).toLocaleDateString()}</td><td>{r.author || "—"}</td><td>{r.rating}</td><td>{r.sentiment}</td><td>{r.status}</td></tr>) : <tr><td colSpan={5}>No reviews imported yet.</td></tr>}</tbody></table>
      </section>
    </div>
  );
}
