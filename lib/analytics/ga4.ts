import "server-only";
import { getGoogleAccessToken } from "./google-auth";

type GaRow = { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] };

async function runReport(accessToken: string, propertyId: string, body: unknown) {
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:runReport`, {
    method: "POST",
    headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = await res.json() as any;
  if (!res.ok) throw new Error(`GA4 API error: ${json?.error?.message || res.status}`);
  return json;
}

function rows(json: any): GaRow[] { return Array.isArray(json?.rows) ? json.rows : []; }
function metric(row: GaRow, i: number) { return Number(row.metricValues?.[i]?.value || 0); }
function dim(row: GaRow, i: number) { return String(row.dimensionValues?.[i]?.value || ""); }

export async function fetchGa4Daily(siteId: string, propertyId: string, startDate: string, endDate: string) {
  const token = await getGoogleAccessToken(siteId);
  const totals = await runReport(token, propertyId, {
    dateRanges: [{ startDate, endDate }],
    dimensions: [{ name: "date" }],
    metrics: [{ name: "totalUsers" }, { name: "sessions" }, { name: "engagedSessions" }, { name: "conversions" }],
  });
  const channels = await runReport(token, propertyId, {
    dateRanges: [{ startDate, endDate }],
    dimensions: [{ name: "date" }, { name: "sessionDefaultChannelGroup" }],
    metrics: [{ name: "sessions" }, { name: "totalUsers" }],
    limit: 10000,
  });
  const landing = await runReport(token, propertyId, {
    dateRanges: [{ startDate, endDate }],
    dimensions: [{ name: "date" }, { name: "landingPagePlusQueryString" }],
    metrics: [{ name: "sessions" }, { name: "totalUsers" }],
    limit: 10000,
  });
  const events = await runReport(token, propertyId, {
    dateRanges: [{ startDate, endDate }],
    dimensions: [{ name: "date" }, { name: "eventName" }],
    metrics: [{ name: "eventCount" }],
    dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: ["generate_lead", "click_phone", "click_directions", "click_cta_primary", "click_cta_secondary", "click_catalog", "click_social", "click_review"] } } },
    limit: 10000,
  });

  const byDate = new Map<string, any>();
  for (const r of rows(totals)) {
    const date = dim(r, 0).replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3");
    byDate.set(date, { users: metric(r,0), sessions: metric(r,1), engagedSessions: metric(r,2), conversions: metric(r,3), topChannels: [], topLandingPages: [], eventCounts: {} });
  }
  for (const r of rows(channels)) {
    const date = dim(r,0).replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3");
    const item = byDate.get(date); if (!item) continue;
    item.topChannels.push({ channel: dim(r,1) || "(not set)", sessions: metric(r,2), users: metric(r,3) });
  }
  for (const r of rows(landing)) {
    const date = dim(r,0).replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3");
    const item = byDate.get(date); if (!item) continue;
    item.topLandingPages.push({ path: dim(r,1) || "/", sessions: metric(r,2), users: metric(r,3) });
  }
  for (const r of rows(events)) {
    const date = dim(r,0).replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3");
    const item = byDate.get(date); if (!item) continue;
    item.eventCounts[dim(r,1)] = metric(r,2);
  }
  for (const item of byDate.values()) {
    item.topChannels.sort((a:any,b:any)=>b.sessions-a.sessions); item.topChannels = item.topChannels.slice(0,10);
    item.topLandingPages.sort((a:any,b:any)=>b.sessions-a.sessions); item.topLandingPages = item.topLandingPages.slice(0,10);
  }
  return byDate;
}
