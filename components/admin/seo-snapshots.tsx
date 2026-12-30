import { generateSeoSnapshotAction } from "@/app/admin/seo-actions";
import type { SeoSnapshot } from "@/lib/sites/seo-history";

/** SEO score trend from persisted snapshots. On-site checks only — no invented external metrics. */
export function SeoSnapshots({ siteId, snapshots }: { siteId: string; snapshots: SeoSnapshot[] }) {
  const chronological = [...snapshots].reverse();
  const points = chronological.map((s, i) => `${(i * 100) / Math.max(chronological.length - 1, 1)},${36 - (s.score * 36) / 100}`).join(" ");
  return (
    <section className="admin-panel" style={{ marginBottom: "1rem" }}>
      <div className="admin-panel__head">
        <div>
          <h2>SEO snapshots</h2>
          <p>On-site checks only, generated from the stored site record. Fix issues in the report below, then generate a fresh snapshot to see the trend move.</p>
        </div>
        <form action={generateSeoSnapshotAction}>
          <input type="hidden" name="siteId" value={siteId} />
          <button type="submit" className="admin-button admin-button--primary">Generate snapshot</button>
        </form>
      </div>
      {!snapshots.length ? (
        <p>No snapshots yet.</p>
      ) : (
        <>
          {chronological.length > 1 && (
            <svg viewBox="0 0 100 36" width="100%" height="72" role="img" aria-label={`SEO score trend from ${chronological[0].score} to ${chronological[chronological.length - 1].score}`} preserveAspectRatio="none">
              <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
            </svg>
          )}
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Date (UTC)</th><th>Score</th><th>Grade</th><th>Change</th><th>High</th><th>Medium</th><th>Low</th><th>Source</th></tr></thead>
              <tbody>
                {snapshots.map((snapshot, i) => {
                  const previous = snapshots[i + 1];
                  const delta = previous ? snapshot.score - previous.score : null;
                  return (
                    <tr key={snapshot.id}>
                      <td>{snapshot.createdAt.replace("T", " ").slice(0, 16)}</td>
                      <td><strong>{snapshot.score}</strong></td>
                      <td>{snapshot.grade}</td>
                      <td>{delta === null ? "—" : delta > 0 ? `+${delta}` : delta}</td>
                      <td>{snapshot.counts.high}</td>
                      <td>{snapshot.counts.medium}</td>
                      <td>{snapshot.counts.low}</td>
                      <td>{snapshot.source}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
