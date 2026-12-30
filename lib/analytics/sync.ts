import "server-only";
import { getAnalyticsConnection, saveAnalyticsConnection, upsertAnalyticsSnapshots } from "./store";
import { fetchGa4Daily } from "./ga4";
import { fetchGscDaily } from "./gsc";
import { runIntegration } from "@/lib/integrations/runs";

function isoDate(d: Date) { return d.toISOString().slice(0, 10); }

export async function syncAnalytics(siteId: string, opts: { days?: number; actor?: string } = {}) {
  const conn = await getAnalyticsConnection(siteId);
  if (!conn) throw new Error("Analytics is not configured for this site.");
  const days = Math.max(1, Math.min(opts.days ?? 3, 90));
  const end = new Date();
  const start = new Date(Date.now() - (days - 1) * 86400000);
  const startDate = isoDate(start);
  const endDate = isoDate(end);
  return await runIntegration({ provider: "google-analytics", siteId, action: "sync", meta: { days, startDate, endDate, actor: opts.actor } }, async () => {
    const snapshots: any[] = [];
    if (conn.ga4PropertyId) {
      const ga = await fetchGa4Daily(siteId, conn.ga4PropertyId, startDate, endDate);
      for (const [date, metrics] of ga.entries()) snapshots.push({ siteId, date, source: "ga4", metrics, createdAt: new Date().toISOString() });
    }
    if (conn.gscSiteUrl) {
      const gsc = await fetchGscDaily(siteId, conn.gscSiteUrl, startDate, endDate);
      for (const [date, metrics] of gsc.entries()) snapshots.push({ siteId, date, source: "gsc", metrics, createdAt: new Date().toISOString() });
    }
    await upsertAnalyticsSnapshots(snapshots);
    await saveAnalyticsConnection({ ...conn, status: "connected", lastSyncAt: new Date().toISOString(), lastError: null, updatedAt: new Date().toISOString() });
    return { snapshots: snapshots.length, startDate, endDate };
  });
}
