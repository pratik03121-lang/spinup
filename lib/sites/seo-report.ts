import { audit, pagePhotos } from "./page-seo";
import { planFor } from "./plans";
import { offPageTypes, type Site, type ThemeTokens } from "./types";

export const offPageLabels: Record<(typeof offPageTypes)[number], string> = {
  google_business: "Google Business Profile",
  citations: "Local citations",
  backlinks: "Backlinks & mentions",
  social: "Social profiles",
  reviews: "Review profiles",
  content: "Content & PR",
  directories: "Industry directories",
  other: "Other activity",
};

export type ReportArea = "on-page" | "local" | "technical" | "geo" | "off-page";
export type ReportSeverity = "high" | "medium" | "low";

export type SeoFinding = {
  id: string;
  area: ReportArea;
  severity: ReportSeverity;
  title: string;
  detail: string;
  pageTitle?: string;
};

export type SeoPageReport = {
  id: string;
  title: string;
  slug: string;
  url: string;
  titleLength: number;
  descriptionLength: number;
  indexable: boolean;
  issues: string[];
  score: number;
};

export type OffPageSummary = {
  total: number;
  done: number;
  inProgress: number;
  planned: number;
  score: number;
  coverage: { type: (typeof offPageTypes)[number]; label: string; done: number; total: number }[];
};

export type SeoReport = {
  generatedAt: string;
  score: number;
  grade: string;
  onPageScore: number;
  offPageScore: number;
  pages: SeoPageReport[];
  findings: SeoFinding[];
  counts: { high: number; medium: number; low: number };
  offPage: OffPageSummary;
};

function clamp(value: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function gradeFor(score: number): string {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 55) return "D";
  return "E";
}

function areaForIssue(issue: string): ReportArea {
  if (/canonical/i.test(issue)) return "technical";
  if (/answer|source/i.test(issue)) return "geo";
  return "on-page";
}

function severityForIssue(issue: string): ReportSeverity {
  if (/Another page uses|one hero/i.test(issue)) return "high";
  if (/blank alt/i.test(issue)) return "low";
  return "medium";
}

/**
 * Builds a live on-page + off-page report for the admin. It only reports what
 * can be verified from the stored site record; it never invents rankings,
 * backlinks, traffic or competitor data.
 */
export function buildSeoReport(site: Site, tokens: ThemeTokens, now = new Date()): SeoReport {
  const plan = planFor(site);
  const base = site.domains[0] ? `https://${site.domains[0]}` : `/sites/${site.slug}`;
  const findings: SeoFinding[] = [];
  const pages: SeoPageReport[] = site.pages.map((page) => {
    const issues = audit(page, site.pages, pagePhotos(site, page, tokens));
    const url = `${base}/${page.slug === "home" ? "" : page.slug}`.replace(/\/$/, page.slug === "home" ? "/" : "");
    for (const [index, issue] of issues.entries()) {
      findings.push({
        id: `${page.id}:${index}`,
        area: areaForIssue(issue),
        severity: severityForIssue(issue),
        title: issue,
        detail: `Page-specific check. Fix on the ${page.title} page in the SEO editor.`,
        pageTitle: page.title,
      });
    }
    return {
      id: page.id,
      title: page.title,
      slug: page.slug,
      url,
      titleLength: page.seoTitle.trim().length,
      descriptionLength: page.seoDescription.trim().length,
      indexable: !page.seo?.noIndex,
      issues,
      score: clamp(100 - issues.length * 8),
    };
  });

  const siteIssue = (id: string, area: ReportArea, severity: ReportSeverity, title: string, detail: string) =>
    findings.push({ id: `site:${id}`, area, severity, title, detail });

  const b = site.business;
  if (site.status !== "published") {
    siteIssue("status", "technical", "high", "Site is not published", "Publish the site so crawlers can reach it. Draft and archived sites are noindex.");
  }
  if (site.status === "published" && site.domains.length === 0) {
    siteIssue("domain", "technical", "medium", "No custom domain is mapped", "Published sites are available on the platform preview URL. Map the client domain to use the canonical origin.");
  }
  if (!b.verified) {
    siteIssue("verified", "local", "high", "Business details are not verified", "Confirm the address, coordinates, hours and phone number with the client in Business → Location & map.");
  }
  if (!b.geo.latitude || !b.geo.longitude) {
    siteIssue("geo", "local", "high", "Map coordinates are missing", "Add verified latitude and longitude so the map, directions and LocalBusiness structured data are accurate.");
  }
  if (!site.seo.googleVerification?.trim()) {
    siteIssue("gsc", "technical", "medium", "Google Search Console is not verified", "Add the verification token in Settings, then submit the sitemap in Search Console.");
  }
  if (!site.seo.bingVerification?.trim()) {
    siteIssue("bing", "technical", "low", "Bing Webmaster Tools is not verified", "Add the verification token in Settings and submit the sitemap.");
  }
  if (site.status === "published" && !site.publishedAt) {
    siteIssue("publishedAt", "technical", "low", "Publish date is missing", "Set the site status to published again to record the launch date.");
  }
  if (!b.socials.length) {
    siteIssue("socials", "off-page", "medium", "No social profiles are linked", "Add the profiles the client controls under Business → Social profiles. Icons appear in the footer and CTA.");
  }
  if (!b.reviews.length) {
    siteIssue("reviews", "off-page", "low", "No review profile is linked", "Link the client’s real Google, Yelp or industry review profile. Never add invented ratings or quotes.");
  }
  if (!b.faqs.length) {
    siteIssue("faqs", "geo", "low", "No business FAQs are published", "Add factual FAQs so answer engines can quote verified business information.");
  }
  const answerPages = site.pages.filter((page) => page.seo?.showAnswer && page.seo.answer?.trim());
  if (plan.geoAnswers && answerPages.length === 0) {
    siteIssue("answers", "geo", "medium", "No visible GEO answers are enabled", "Write and enable at least one factual answer on a key page, with a source where relevant.");
  }
  if (!plan.geoAnswers) {
    siteIssue("plan-geo", "geo", "low", "GEO answers are not included in this plan", "Upgrade to Growth or above to publish answer blocks and their citation data.");
  }
  if (!plan.aiSeo) {
    siteIssue("plan-ai", "on-page", "low", "AI-assisted SEO drafting is not included", "Starter includes local drafts only. Upgrade to use the OpenAI-assisted workflow.");
  }
  if (!plan.customDomains) {
    siteIssue("plan-domain", "technical", "low", "Custom domains are not included", "This plan uses the platform preview URL. Upgrade to map the client’s own domain.");
  }

  const tracked = site.offPage?.activities ?? [];
  if (plan.offPageReport) {
    const done = tracked.filter((activity) => activity.status === "done").length;
    if (tracked.length === 0) {
      siteIssue("offpage-empty", "off-page", "medium", "No off-page activity is recorded", "Log Google Business Profile work, citations, backlinks, social profiles and directory submissions below.");
    } else if (done < tracked.length) {
      siteIssue("offpage-open", "off-page", "low", `${tracked.length - done} off-page activities are still open`, "Update planned and in-progress items as the launch work is completed.");
    }
    for (const type of ["google_business", "citations", "backlinks"] as const) {
      if (!tracked.some((activity) => activity.type === type)) {
        siteIssue(
          `offpage-${type}`,
          "off-page",
          type === "google_business" ? "medium" : "low",
          `No ${offPageLabels[type].toLowerCase()} activity recorded`,
          `Add the ${offPageLabels[type].toLowerCase()} work you complete. Only record verified listings and links.`,
        );
      }
    }
  }

  const onPageScore = pages.length
    ? clamp(pages.reduce((total, page) => total + page.score, 0) / pages.length)
    : 0;
  const sitePenalty = findings
    .filter((finding) => !pages.some((page) => page.id === finding.id.split(":")[0]))
    .reduce((total, finding) => total + (finding.severity === "high" ? 6 : finding.severity === "medium" ? 3 : 1), 0);
  const score = clamp(onPageScore - sitePenalty);
  const done = tracked.filter((activity) => activity.status === "done").length;
  const inProgress = tracked.filter((activity) => activity.status === "in_progress").length;
  const planned = tracked.filter((activity) => activity.status === "planned").length;
  const offPageScore = tracked.length ? clamp((done / tracked.length) * 100) : 100;
  const coverage = offPageTypes
    .filter((type) => type !== "other")
    .map((type) => ({
      type,
      label: offPageLabels[type],
      done: tracked.filter((activity) => activity.type === type && activity.status === "done").length,
      total: tracked.filter((activity) => activity.type === type).length,
    }));

  return {
    generatedAt: now.toISOString(),
    score,
    grade: gradeFor(score),
    onPageScore,
    offPageScore,
    pages,
    findings,
    counts: {
      high: findings.filter((finding) => finding.severity === "high").length,
      medium: findings.filter((finding) => finding.severity === "medium").length,
      low: findings.filter((finding) => finding.severity === "low").length,
    },
    offPage: { total: tracked.length, done, inProgress, planned, score: offPageScore, coverage },
  };
}

export function reportToCsv(report: SeoReport, site: Site): string {
  const rows: string[][] = [
    ["SEO report", site.business.name, site.domains[0] ?? `/sites/${site.slug}`],
    ["Generated", report.generatedAt, ""],
    ["Overall score", String(report.score), report.grade],
    ["On-page score", String(report.onPageScore), ""],
    ["Off-page score", String(report.offPageScore), ""],
    [],
    ["Area", "Severity", "Page", "Finding", "Detail"],
    ...report.findings.map((finding) => [finding.area, finding.severity, finding.pageTitle ?? "Site-wide", finding.title, finding.detail]),
    [],
    ["Page", "URL", "Title length", "Description length", "Indexable", "Score", "Issues"],
    ...report.pages.map((page) => [
      page.title,
      page.url,
      String(page.titleLength),
      String(page.descriptionLength),
      page.indexable ? "yes" : "noindex",
      String(page.score),
      page.issues.join(" | "),
    ]),
    [],
    ["Off-page type", "Completed", "Recorded"],
    ...report.offPage.coverage.map((entry) => [entry.label, String(entry.done), String(entry.total)]),
  ];
  return rows
    .map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\r\n");
}
