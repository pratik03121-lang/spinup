import "server-only";
import { getGoogleAccessToken } from "./google-auth";

async function querySearchConsole(accessToken: string, siteUrl: string, body: unknown) {
  const res = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`, {
    method: "POST",
    headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = await res.json() as any;
  if (!res.ok) throw new Error(`Search Console API error: ${json?.error?.message || res.status}`);
  return json;
}

export async function fetchGscDaily(siteId: string, siteUrl: string, startDate: string, endDate: string) {
  const token = await getGoogleAccessToken(siteId);
  const byDate = new Map<string, any>();
  const totals = await querySearchConsole(token, siteUrl, { startDate, endDate, dimensions: ["date"], rowLimit: 1000 });
  for (const row of totals.rows ?? []) {
    const date = row.keys?.[0];
    if (!date) continue;
    byDate.set(date, { clicks: row.clicks || 0, impressions: row.impressions || 0, ctr: row.ctr || 0, position: row.position || 0, topQueries: [], topPages: [] });
  }
  const queries = await querySearchConsole(token, siteUrl, { startDate, endDate, dimensions: ["date", "query"], rowLimit: 5000 });
  for (const row of queries.rows ?? []) {
    const [date, query] = row.keys ?? [];
    const item = byDate.get(date); if (!item) continue;
    item.topQueries.push({ query, clicks: row.clicks || 0, impressions: row.impressions || 0, ctr: row.ctr || 0, position: row.position || 0 });
  }
  const pages = await querySearchConsole(token, siteUrl, { startDate, endDate, dimensions: ["date", "page"], rowLimit: 5000 });
  for (const row of pages.rows ?? []) {
    const [date, page] = row.keys ?? [];
    const item = byDate.get(date); if (!item) continue;
    item.topPages.push({ page, clicks: row.clicks || 0, impressions: row.impressions || 0, ctr: row.ctr || 0, position: row.position || 0 });
  }
  for (const item of byDate.values()) {
    item.topQueries.sort((a:any,b:any)=>b.clicks-a.clicks); item.topQueries = item.topQueries.slice(0,10);
    item.topPages.sort((a:any,b:any)=>b.clicks-a.clicks); item.topPages = item.topPages.slice(0,10);
  }
  return byDate;
}
