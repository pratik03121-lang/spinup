import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { checks } from "../sites/deployment";
import { compatible, siteTechnology } from "../sites/plans";
import { siteSchema } from "../sites/schema";
import type { Site, Theme } from "../sites/types";

// Only content needed by the public renderer. Never serialize account or operational records.
export function content(site: Site, theme: Theme) {
  const { slug, business, pages, logo, labels, cta, forms, footerText, hideCredit, plan, technology } = site;
  const { title, description, ogImage } = site.seo;
  return {
    site: { id:"website", slug, business, pages:pages.map(p=>({...p,sections:p.sections.filter(s=>!s.hidden)})), logo, labels, cta, forms, footerText, hideCredit,
      plan, technology, seo:{title, description, ogImage}, themeId:"design", status:"published" as const,
      clientName:business.name, domains:[], isDemo:false, notes:"", createdAt:site.createdAt,
      updatedAt:site.createdAt, publishedAt:null },
    theme: { id:"design", name:theme.name, description:"Independent website design", tokens:theme.tokens,
      technology, tier:theme.tier, builtIn:false, createdAt:theme.createdAt, updatedAt:theme.updatedAt }
  };
}
export type Snapshot = ReturnType<typeof content>;

export function revision(site: Site, theme: Theme) {
  return createHash("sha256").update(JSON.stringify([content(site, theme),site.themeId,site.store,site.domains,site.deployment?.merchant || ""])).digest("hex");
}

export function blockers(site: Site, theme: Theme) {
  const problems: string[] = [];
  if (site.technology !== "wordpress-acf" && site.pages.some(p => (site.plan !== "starter" && p.slug==="cms") || (site.plan==="pro" && p.slug==="online-shop"))) problems.push("Rename pages conflicting with reserved CMS or store paths.");
  if (site.status === "archived" || site.themeId !== theme.id || !compatible(site.plan ?? "custom",theme,siteTechnology(site))) problems.push("Check active theme, package and technology.");
  if (!siteSchema.safeParse({...site,status:"published"}).success || site.business.verified === false) problems.push("Verify business details and replace placeholders.");
  if (site.pages.some(p=>!p.sections.some(s=>!s.hidden) || !p.seoTitle || !p.seoDescription)) problems.push("Complete pages and SEO.");
  for (const item of checks) if (!site.deployment?.checks.includes(item)) problems.push(item);
  return problems;
}

export function paths({site,theme}: Snapshot) {
  const b = site.business;
  return new Set([site.logo,b.primaryImage,site.seo.ogImage,theme.tokens.heroImage,...b.images.map(i=>i.src),
    ...site.pages.flatMap(p=>[p.seo?.image,...p.sections.flatMap(s=>[s.image,...(s.items ?? []).map(i=>i.src)])])]
    .filter((s):s is string => !!s));
}

export async function media(snapshot: Snapshot, siteId: string) {
  const assets: Record<string, Buffer> = {};
  const root = await realpath(path.resolve("public"));
  let size = 0;
  for (const src of paths(snapshot)) {
    if (!/^\/(images|uploads|samples)\/[a-zA-Z0-9_-]+\.(webp|png|jpg|jpeg|avif)$/.test(src)) throw Error("Use local raster images for export.");
    if (src.startsWith("/uploads/client-") && !src.startsWith("/uploads/client-"+createHash("sha256").update(siteId).digest("hex").slice(0,24)+"-")) throw Error("Re-upload this image for the current site.");
    const file = path.join(root,src);
    if (await realpath(file) !== file || (size += (await stat(file)).size) > 32*1024*1024) throw Error("Unsafe file or media limit exceeded.");
    const bytes = await readFile(file);
    const signature = bytes.subarray(0,12).toString("hex");
    const valid = src.endsWith(".webp") ? signature.startsWith("52494646") && signature.endsWith("57454250") :
      src.endsWith(".png") ? signature.startsWith("89504e470d0a1a0a") :
      src.endsWith(".avif") ? signature.endsWith("6674797061766966") : signature.startsWith("ffd8ff");
    if (!valid) throw Error("Invalid image data.");
    assets[src.slice(1)] = bytes;
  }
  return assets;
}

export function launchIssues(site: Site, theme: Theme) {
  const config = site.deployment;
  if (site.plan !== "growth" && site.plan !== "pro") return [];
  const issues = blockers(site,theme);
  if (theme.exportEnabled === false || config?.readyRevision !== revision(site,theme)) issues.push("Approve the latest source.");
  const wp = site.technology==="wordpress-acf";
  const required = wp ? ["Hosting","WordPress","Theme","ACF","Content import","CMS","SSL"] : ["CMS","Build","Database","Deployment","SSL"];
  if (site.plan==="pro") required.push(...(wp?["WooCommerce"]:[]),"Payment testing");
  for(const step of required) if(!config?.completed.some(item=>item===step)) issues.push(step);
  if (!config?.website || !config.dashboard) issues.push("Configure site and dashboard URLs.");
  if (site.plan==="pro" && !wp && !config?.merchant && !process.env.STRIPE_SECRET_KEY?.trim() && !(process.env.PAYPAL_CLIENT_ID?.trim() && process.env.PAYPAL_CLIENT_SECRET?.trim())) issues.push("Hosted commerce requires Stripe or PayPal credentials (set STRIPE_SECRET_KEY or PAYPAL_CLIENT_ID/PAYPAL_CLIENT_SECRET). Store launch disabled.");
  return issues;
}

export function developmentStage(site:Site, theme:Theme, stage?:string) {
  if (site.status==="published") return "Published";
  if (site.status==="archived") return "Archived";
  if (site.deployment?.readyRevision===revision(site,theme) && !launchIssues(site,theme).length) return "Ready for launch";
  if (stage==="submitted" || site.deployment) return "Under review";
  if (stage==="in_progress") return "Under development";
  if (stage==="setup") return "Content pending";
  if (site.themeId) return "Theme selected";
  return site.plan && site.technology ? "Package & technology selected" : "Draft";
}
