import Link from "next/link";
import { ConfirmSubmit } from "./confirm-submit";
import { addKeywordAction, deleteKeywordAction, saveGscPropertyAction, syncRankingsAction, testGscConnectionAction } from "@/app/admin/rank-actions";
import { deriveGscProperty, type RankData, type RankKeyword, type RankSnapshot } from "@/lib/sites/rank-history";
import type { Site } from "@/lib/sites/types";

function byKeyword(snapshots: RankSnapshot[], keywordId: string): RankSnapshot[] {
  return snapshots.filter((s) => s.keywordId === keywordId).sort((a, b) => a.date.localeCompare(b.date));
}

function latestOf(series: RankSnapshot[]): RankSnapshot | undefined {
  return series[series.length - 1];
}

function sparkline(series: RankSnapshot[]): string {
  if (series.length < 2) return "";
  const maxPos = Math.max(10, ...series.map((s) => s.position));
  return series.map((s, i) => {
    const x = (i * 100) / (series.length - 1);
    const y = 2 + ((s.position - 1) / Math.max(maxPos - 1, 1)) * 26;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
}

function mainChart(series: RankSnapshot[]): { points: string; maxPos: number } {
  const maxPos = Math.max(10, ...series.map((s) => s.position));
  const points = series.map((s, i) => {
    const x = series.length === 1 ? 50 : (i * 100) / (series.length - 1);
    const y = 4 + ((s.position - 1) / Math.max(maxPos - 1, 1)) * 84;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return { points: points.join(" "), maxPos };
}

/** Keyword rankings from Google Search Console (free). Detailed table + trend chart. */
export function RankingsPanel({
  site, data, configured, serviceEmail, selectedKeywordId, okMsg, errorMsg,
}: {
  site: Site;
  data: RankData;
  configured: boolean;
  serviceEmail?: string | null;
  selectedKeywordId?: string;
  okMsg?: string;
  errorMsg?: string;
}) {
  const property = deriveGscProperty(site);
  const selected: RankKeyword | undefined =
    data.keywords.find((k) => k.id === selectedKeywordId) ?? data.keywords[0];
  const selectedSeries = selected ? byKeyword(data.snapshots, selected.id) : [];
  const chart = selectedSeries.length > 1 ? mainChart(selectedSeries) : null;
  const inTop10 = data.keywords.filter((k) => {
    const latest = latestOf(byKeyword(data.snapshots, k.id));
    return latest && latest.position <= 10;
  }).length;

  return (
    <section className="admin-panel" style={{ marginBottom: "1rem" }}>
      <div className="admin-panel__head">
        <div>
          <h2>Keyword rankings</h2>
          <p>
            Positions from Google Search Console (free, official data — positions lag 2–3 days).{" "}
            {data.keywords.length} tracked · {inTop10} in top 10
            {property ? <> · property <code>{property}</code></> : <> · no property connected yet</>}
          </p>
        </div>
        <form action={syncRankingsAction}>
          <input type="hidden" name="siteId" value={site.id} />
          <button type="submit" className="admin-button admin-button--primary">Sync now</button>
        </form>
      </div>

      {okMsg && <p className="admin-alert admin-alert--success" role="status">{okMsg}</p>}
      {errorMsg && <p className="admin-alert admin-alert--error" role="alert">{errorMsg}</p>}

      {!configured ? (
        <p className="admin-hint">
          Rank tracking is not connected yet. One-time free setup: create a Google Cloud service account and paste its key into the
          server env (<code>GOOGLE_SERVICE_ACCOUNT_JSON</code>), then add that email as a user on this site's Search Console property.
          Full step-by-step: <code>docs/RANK-TRACKING.md</code>.
          {serviceEmail ? <> Service account: <code>{serviceEmail}</code></> : null}
        </p>
      ) : (
        <p className="admin-hint">
          Service account{serviceEmail ? <> <code>{serviceEmail}</code></> : ""} — make sure it is added as a user on the Search Console
          property below, then use <strong>Test connection</strong>.
        </p>
      )}

      <form action={saveGscPropertyAction} className="admin-row-actions" style={{ marginBottom: "0.5rem" }}>
        <input type="hidden" name="siteId" value={site.id} />
        <label>Search Console property{" "}
          <input className="admin-input" name="gscProperty" defaultValue={site.gscProperty ?? ""} placeholder={property ?? "sc-domain:venue.com"} style={{ minWidth: "280px" }} />
        </label>
        <button type="submit" className="admin-button">Save property</button>
      </form>
      <form action={testGscConnectionAction} style={{ marginBottom: "0.75rem" }}>
        <input type="hidden" name="siteId" value={site.id} />
        <button type="submit" className="admin-text-link">Test connection</button>
      </form>

      <form action={addKeywordAction} className="admin-row-actions" style={{ marginBottom: "0.75rem" }}>
        <input type="hidden" name="siteId" value={site.id} />
        <input className="admin-input" name="keyword" required maxLength={160} placeholder="Track a keyword…" aria-label="Keyword to track" />
        <input className="admin-input" name="pageUrl" maxLength={500} placeholder="Page URL (optional)" aria-label="Page URL (optional)" />
        <button type="submit" className="admin-button">Add keyword</button>
      </form>

      {selected && chart && (
        <div style={{ marginBottom: "1rem" }}>
          <h3>“{selected.keyword}” position trend</h3>
          <svg viewBox="0 0 100 100" width="100%" height="160" role="img"
            aria-label={`Position trend for ${selected.keyword}: latest ${latestOf(selectedSeries)?.position}`}
            preserveAspectRatio="none" style={{ border: "1px solid #ddd", borderRadius: "8px", background: "#fff" }}>
            <polyline points={chart.points} fill="none" stroke="#2563eb" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          </svg>
          <small>Position {selectedSeries[0].position} → {latestOf(selectedSeries)?.position} · scale 1–{Math.round(chart.maxPos)} (lower is better) · {selectedSeries[0].date} to {latestOf(selectedSeries)?.date}</small>
        </div>
      )}

      {!data.keywords.length ? (
        <p>No tracked keywords yet. Add one above or run a sync — top queries are added automatically.</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Keyword</th><th>Position</th><th>Change</th><th>Clicks</th><th>Impr.</th><th>Trend</th><th>Last data</th><th /></tr></thead>
            <tbody>
              {data.keywords.map((keyword) => {
                const series = byKeyword(data.snapshots, keyword.id);
                const latest = latestOf(series);
                const prev = series.length > 1 ? series[series.length - 2] : undefined;
                const delta = latest && prev ? Math.round((prev.position - latest.position) * 10) / 10 : null;
                const isSelected = selected?.id === keyword.id;
                return (
                  <tr key={keyword.id} style={isSelected ? { background: "#eef4ff" } : undefined}>
                    <td>
                      <Link className="admin-text-link" href={`/admin/sites/${site.id}?tab=report&rankKeyword=${keyword.id}`}>
                        {keyword.keyword}
                      </Link>
                      {keyword.pageUrl && <span className="admin-table__sub">{keyword.pageUrl}</span>}
                      <span className="admin-table__sub">source: {keyword.source}</span>
                    </td>
                    <td>{latest ? <strong>#{Math.round(latest.position)}</strong> : "—"}</td>
                    <td>
                      {delta === null ? "—" : delta > 0
                        ? <span style={{ color: "#15803d" }}>▲ {delta}</span>
                        : delta < 0 ? <span style={{ color: "#b91c1c" }}>▼ {Math.abs(delta)}</span> : "—"}
                    </td>
                    <td>{latest?.clicks ?? "—"}</td>
                    <td>{latest?.impressions ?? "—"}</td>
                    <td>
                      {series.length > 1 ? (
                        <svg viewBox="0 0 100 30" width="96" height="28" role="img" aria-label={`Trend for ${keyword.keyword}`} preserveAspectRatio="none">
                          <polyline points={sparkline(series)} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                        </svg>
                      ) : "—"}
                    </td>
                    <td>{latest?.date ?? "no data yet"}</td>
                    <td>
                      <form action={deleteKeywordAction} style={{ display: "inline" }}>
                        <input type="hidden" name="siteId" value={site.id} />
                        <input type="hidden" name="keywordId" value={keyword.id} />
                        <ConfirmSubmit className="admin-text-link" message={`Stop tracking "${keyword.keyword}"?`}>Remove</ConfirmSubmit>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
