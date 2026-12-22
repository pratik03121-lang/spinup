import { z } from "zod";

const honeybBacklinkPageSchema = z.object({
  data: z.array(
    z.object({
      sourceUrl: z.url({ protocol: /^https?$/ }),
      targetUrl: z.url({ protocol: /^https?$/ }),
      anchor: z.string().nullable(),
      dofollow: z.boolean().nullable(),
      firstSeen: z.string().nullable(),
      lastSeen: z.string().nullable(),
      domainRank: z.number().int().nullable(),
    }),
  ).max(1000),
  meta: z.object({
    count: z.number().int().min(0),
    total: z.number().int().min(0).nullable(),
    nextCursor: z.string().nullable(),
    target: z.string(),
    targetType: z.enum(["domain", "page"]),
    checkedAt: z.iso.datetime(),
    costMicroUsd: z.number().int().min(0),
  }),
});

export type HoneybBacklinkPage = z.infer<typeof honeybBacklinkPageSchema>;

export async function fetchHoneybBacklinks(
  domain: string,
  cursor?: string,
  limit = 100,
): Promise<HoneybBacklinkPage> {
  const apiKey = process.env.HONEYB_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Honeyb API is not configured. Add HONEYB_API_KEY to the server environment and restart the app.");
  }

  const response = await fetch("https://app.honeyb.ai/api/platform/v1/backlinks/list", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ target: domain, limit, ...(cursor ? { cursor } : {}) }),
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const body = payload && typeof payload === "object" ? payload : null;
    const providerMessage = body && "message" in body && typeof body.message === "string" ? body.message : "";
    if (response.status === 401) throw new Error("Honeyb rejected the API key. Check HONEYB_API_KEY in the server environment.");
    if (response.status === 402) throw new Error("Honeyb has insufficient prepaid credits for this backlink request.");
    if (response.status === 429) throw new Error("Honeyb rate limit reached. Wait before requesting another backlink page.");
    if (response.status === 502) throw new Error("Honeyb's backlink data source is temporarily unavailable; no charge was made.");
    throw new Error(providerMessage || `Honeyb backlink request failed with HTTP ${response.status}.`);
  }

  const parsed = honeybBacklinkPageSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error("Honeyb returned an unexpected backlink response. No data was saved.");
  }
  return parsed.data;
}

