import "server-only";
import { planFor } from "@/lib/sites/plans";
import type { Site } from "@/lib/sites/types";

export type AiDraftKind = "seo" | "faq" | "alt" | "copy";

export type AiDraftResult = {
  ok: boolean;
  kind: AiDraftKind;
  draft?: Record<string, unknown>;
  notes?: string[];
  error?: string;
  source: "openai" | "local";
};

function localSeoDraft(site: Site) {
  const name = site.business.name;
  const city = site.business.address.city;
  const area = site.business.address.neighbourhood || city;
  const category = site.business.category || "local business";
  return {
    title: `${name} | ${category}${city ? ` in ${city}` : ""}`.slice(0, 70),
    description: `${name} is a ${category.toLowerCase()}${area ? ` in ${area}` : ""}${city ? `, ${city}` : ""}. Find address, hours, contact details, and directions.`.slice(0, 170),
    faq: [
      { question: `Where is ${name} located?`, answer: `${name} is located at ${[site.business.address.street, site.business.address.neighbourhood, site.business.address.city].filter(Boolean).join(", ")}.` },
      { question: `How can I contact ${name}?`, answer: site.business.contact.phoneDisplay ? `You can contact ${name} by phone at ${site.business.contact.phoneDisplay}${site.business.contact.email ? ` or by email at ${site.business.contact.email}` : ""}.` : `Contact details are available on the contact page.` },
    ],
  };
}

export async function generateAiDraft(site: Site, kind: AiDraftKind, context?: { pageTitle?: string; sectionText?: string; imageAlt?: string }): Promise<AiDraftResult> {
  const plan = planFor(site);
  if (!plan.aiSeo) {
    return { ok: false, kind, source: "local", error: "AI drafts are available on Growth/Pro plans. Starter sites can use local drafts only." };
  }
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const base = localSeoDraft(site);
  if (!apiKey) {
    const draft = kind === "seo" ? { title: base.title, description: base.description }
      : kind === "faq" ? { faqs: base.faq }
      : kind === "alt" ? { alt: `${site.business.name}${context?.pageTitle ? ` - ${context.pageTitle}` : ""} photo` }
      : { copy: (context?.sectionText || site.business.shortDescription || "").slice(0, 300) };
    return { ok: true, kind, source: "local", draft, notes: ["OPENAI_API_KEY not configured; generated a local verified-data draft. Review before applying."] };
  }

  const verifiedContext = {
    name: site.business.name,
    category: site.business.category,
    tagline: site.business.tagline,
    shortDescription: site.business.shortDescription,
    address: site.business.address,
    phone: site.business.contact.phoneDisplay,
    hoursNote: site.business.hours.note,
    services: (site.business.menu?.sections || []).flatMap((s) => s.items || []).slice(0, 12).map((i) => i.name),
    pageTitle: context?.pageTitle,
    sectionText: (context?.sectionText || "").slice(0, 1200),
  };

  const prompt = {
    seo: "Return JSON with keys title (max 70 chars) and description (max 170 chars).",
    faq: "Return JSON with key faqs: array of {question, answer}. Max 4 FAQs.",
    alt: "Return JSON with key alt (max 140 chars), descriptive and factual.",
    copy: "Return JSON with key copy (max 280 chars), clear and factual.",
  }[kind];

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.OPENAI_SEO_MODEL || "gpt-4.1-mini",
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "You write factual website content drafts for a local business. Use ONLY the verified business facts provided. Do not invent awards, ratings, review counts, prices, guarantees, medical/legal claims, or unverifiable superlatives. Keep copy specific, plain, and useful. " + prompt },
          { role: "user", content: JSON.stringify(verifiedContext) },
        ],
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return { ok: false, kind, source: "openai", error: `AI request failed (HTTP ${response.status}).` };
    const json = await response.json() as { choices?: { message?: { content?: string } }[] };
    const content = json.choices?.[0]?.message?.content;
    if (!content) return { ok: false, kind, source: "openai", error: "AI returned no content." };
    const draft = JSON.parse(content) as Record<string, unknown>;
    return { ok: true, kind, source: "openai", draft, notes: ["Draft generated from verified site data. Review and edit before applying."] };
  } catch (error) {
    return { ok: false, kind, source: "openai", error: error instanceof Error ? error.message : "AI draft failed." };
  }
}
