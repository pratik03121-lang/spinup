import "server-only";
import { listAnalyticsSnapshots, getAnalyticsConnection, getOAuthToken } from "./store";
import { readInbox } from "@/lib/sites/store";

export async function getAnalyticsDashboard(siteId: string, days = 28) {
  const [connection, token, snapshots, leads] = await Promise.all([
    getAnalyticsConnection(siteId),
    getOAuthToken(siteId, "google"),
    listAnalyticsSnapshots(siteId, Math.max(days, 90)),
    readInbox(siteId),
  ]);
  const cutoff = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  const inRange = snapshots.filter((s) => s.date >= cutoff);
  const ga = inRange.filter((s) => s.source === "ga4");
  const gsc = inRange.filter((s) => s.source === "gsc");
  const sum = (arr: any[], key: string) => arr.reduce((n, r) => n + Number((r.metrics as any)?.[key] || 0), 0);
  const eventTotals: Record<string, number> = {};
  for (const row of ga) {
    const counts = ((row.metrics as any)?.eventCounts || {}) as Record<string, number>;
    for (const [k, v] of Object.entries(counts)) eventTotals[k] = (eventTotals[k] || 0) + Number(v || 0);
  }
  const topChannels = mergeTop(ga.flatMap((r) => ((r.metrics as any)?.topChannels || []) as any[]), "channel", ["sessions", "users"]);
  const topLandingPages = mergeTop(ga.flatMap((r) => ((r.metrics as any)?.topLandingPages || []) as any[]), "path", ["sessions", "users"]);
  const topQueries = mergeTop(gsc.flatMap((r) => ((r.metrics as any)?.topQueries || []) as any[]), "query", ["clicks", "impressions"]);
  const topGscPages = mergeTop(gsc.flatMap((r) => ((r.metrics as any)?.topPages || []) as any[]), "page", ["clicks", "impressions"]);
  const attributedLeads = leads.filter((l) => (l.createdAt || l.created) >= cutoff + "T00:00:00").slice(0, 50);
  return {
    connection, hasToken: Boolean(token), days,
    totals: {
      users: sum(ga, "users"), sessions: sum(ga, "sessions"), engagedSessions: sum(ga, "engagedSessions"), conversions: sum(ga, "conversions"),
      gscClicks: sum(gsc, "clicks"), gscImpressions: sum(gsc, "impressions"),
    },
    eventTotals, topChannels, topLandingPages, topQueries, topGscPages,
    timeseries: ga.map((r) => ({ date: r.date, ...(r.metrics as any) })),
    gscTimeseries: gsc.map((r) => ({ date: r.date, ...(r.metrics as any) })),
    attributedLeads,
    leadTotals: {
      total: attributedLeads.length,
      contact: attributedLeads.filter((l)=>l.kind==="contact").length,
      subscribe: attributedLeads.filter((l)=>l.kind==="subscribe").length,
      phoneClicks: eventTotals.click_phone || 0,
      directionClicks: eventTotals.click_directions || 0,
    },
  };
}

function mergeTop(items: any[], key: string, sums: string[]) {
  const map = new Map<string, any>();
  for (const item of items) {
    const k = String(item?.[key] || "(not set)");
    const prev = map.get(k) || { [key]: k };
    for (const s of sums) prev[s] = Number(prev[s] || 0) + Number(item?.[s] || 0);
    map.set(k, prev);
  }
  return [...map.values()].sort((a,b)=>Number(b[sums[0]]||0)-Number(a[sums[0]]||0)).slice(0, 10);
}
