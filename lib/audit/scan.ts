import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import ipaddr from "ipaddr.js";
import robotsParser from "robots-parser";
import { load } from "cheerio/slim";

const bot = "SpinupSEO";
const limit = 20;
export class ScanError extends Error {}

export function publicUrl(input: string, base?: string) {
  try {
    const url = new URL(input, base);
    url.hash = "";
    if (["http:", "https:"].includes(url.protocol) && !url.port && !url.username &&
        !url.password && url.hostname.includes(".") && url.href.length <= 1024) return url;
  } catch {}
  throw new ScanError("Enter a public HTTP or HTTPS website without credentials or custom ports.");
}

export function permitted(address: string) {
  return ipaddr.IPv4.isValid(address) && ipaddr.parse(address).range() === "unicast"
    && address !== "168.63.129.16";
}

type Reply = { status: number; body: string; type: string; robots?: string; location?: string };

// Pin the validated IPv4 address for this connection. Preserve the hostname for TLS.
async function request(url: URL, deadline: number): Promise<Reply> {
  const signal = AbortSignal.timeout(Math.max(1, Math.min(5500, deadline - Date.now())));
  const { address } = await Promise.race([
    lookup(url.hostname, { family: 4 }),
    new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(new Error("Timeout")))),
  ]);
  if (!permitted(address)) throw new ScanError("Only public websites are supported.");
  return new Promise((resolve, reject) => {
    const transport = url.protocol === "https:" ? https : http;
    transport.get(url, {
      agent: false, signal, family: 4,
      lookup: (_, __, done) => done(null, address, 4),
      headers: { "User-Agent": bot + "/1.0", "Accept-Encoding": "identity" },
    }, res => {
      const status = res.statusCode ?? 0;
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("error", reject);
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > 2_000_000) res.destroy(new ScanError("Response exceeds the 2 MB scan limit."));
        else chunks.push(chunk);
      });
      res.on("end", () => resolve({
        status, body: Buffer.concat(chunks).toString("utf8"), type: res.headers["content-type"] ?? "",
        robots: String(res.headers["x-robots-tag"] ?? ""), location: res.headers.location,
      }));
    }).on("error", reject);
  });
}

export type Severity = "Error" | "Warning" | "Notice";
const weights = { Error: 5, Warning: 2, Notice: 1 };
type Issue = { url: string; category: string; level: Severity; label: string };
export type Audit = Awaited<ReturnType<typeof scan>>;

export async function scan(input: string, get = request) {
  const deadline = Date.now() + 23500;
  const start = publicUrl(/^https?:/i.test(input) ? input : "https://" + input);
  const issues: Issue[] = [];
  const groups = new Map<string, { checks: number; possible: number; lost: number }>();
  function check(url: URL, category: string, level: Severity, failed: boolean, label: string) {
    const g = groups.get(category) ?? { checks: 0, possible: 0, lost: 0 };
    g.checks++;
    g.possible += weights[level];
    if (failed) {
      g.lost += weights[level];
      issues.push({ url: url.href, category, level, label });
    }
    groups.set(category, g);
  }

  const policies = new Map<string, ReturnType<typeof robotsParser>>();
  const visited = new Set<string>();
  const queue = new Set([start.href]);
  const pages: { url: string; status: string }[] = [];
  const titles = new Map<string, URL[]>(), descriptions = new Map<string, URL[]>();
  let origin = "", html = 0;
  async function fetchPage(url: URL, first: boolean) {
    for (let hop = 0; hop <= 5; hop++) {
      if (Date.now() >= deadline) throw new ScanError("Scan time limit reached.");
      let policy = policies.get(url.origin);
      if (!policy) {
        const path = new URL("/robots.txt", url);
        let robotsUrl = path;
        let robots = await get(robotsUrl, deadline);
        for (let n = 0; n < 5 && robots.status >= 300 && robots.status < 400 && robots.location; n++) {
          robotsUrl = publicUrl(robots.location, robotsUrl.href);
          robots = await get(robotsUrl, deadline);
        }
        if (![200, 404, 410].includes(robots.status)) throw new ScanError("Cannot verify robots.txt (HTTP " + robots.status + ").");
        policy = robotsParser(path.href, robots.status === 200 ? robots.body : "");
        policies.set(url.origin, policy);
      }
      if (policy.isDisallowed(url.href, bot)) throw new ScanError("Blocked by robots.txt");
      const reply = await get(url, deadline);
      if (![301,302,303,307,308].includes(reply.status) || !reply.location) return { url, reply, policy };
      url = publicUrl(reply.location, url.href);
      if (!first && url.origin !== origin) throw new ScanError("External redirect");
    }
    throw new ScanError("Redirect limit exceeded");
  }

  async function inspect(target: string, first: boolean) {
    const { url, reply, policy } = await fetchPage(publicUrl(target), first);
    if (first) origin = url.origin;
    if (visited.has(url.href)) return;
    visited.add(url.href);
    const { status, body, type } = reply;
    const ok = status >= 200 && status < 300;
    if (first && (!ok || !/html/i.test(type))) throw new ScanError("No readable HTML at this address (HTTP " + status + ").");
    pages.push({ url: target, status: String(status) + (target !== url.href ? " → " + url.href : "") });
    check(url, "Crawlability", "Error", !ok, "HTTP " + status + " response");
    if (!ok || !/html/i.test(type)) return;
    if (!body.trim()) throw new ScanError("Empty HTML response");
    html++;
    if (first) {
      check(url, "Crawlability", "Notice", !policy.getSitemaps().length, "No sitemap declared in robots.txt");
      check(url, "Crawlability", "Error", url.protocol !== "https:", "Website served over HTTP");
    }
    const $ = load(body);
    const test = (category: string, level: Severity, failed: boolean, label: string) => check(url, category, level, failed, label);
    const meta = (name: string) => $('meta[name="' + name + '" i]').first().attr("content")?.trim() || "";
    const title = $("title").not("svg title").first().text().trim(), desc = meta("description");
    for (const [map, text] of [[titles, title], [descriptions, desc]] as const) {
      const key = text.toLowerCase().replace(/\s+/g, " ");
      if (key) map.set(key, [...(map.get(key) ?? []), url]);
    }
    test("Metadata", "Error", !title, "Missing or empty title");
    test("Metadata", "Warning", $("title").not("svg title").length > 1, "Multiple title tags");
    test("Metadata", "Warning", !desc, "Missing meta description");
    test("Metadata", "Warning", $('meta[name="description" i]').length > 1, "Multiple meta descriptions");
    if (title) test("Metadata", "Notice", title.length > 65, "Title exceeds 65 characters (" + title.length + ")");
    if (desc) test("Metadata", "Notice", desc.length > 165, "Description exceeds 165 characters (" + desc.length + ")");
    const canon = $('link[rel~="canonical" i]');
    test("Crawlability", "Warning", !canon.attr("href")?.trim(), "Missing canonical URL");
    test("Crawlability", "Error", canon.length > 1, "Multiple canonical tags");
    test("Crawlability", "Warning", /\b(noindex|none)\b/i.test(meta("robots")+" "+meta("googlebot")+" "+reply.robots), "Indexing restricted by robots directive");
    test("Content", "Warning", !$("h1").text().trim(), "Missing or empty H1");
    test("Content", "Notice", $("h1").length > 1, "Multiple H1 headings");
    test("Content", "Warning", !$("html").attr("lang")?.trim(), "Missing document language");
    test("Mobile & media", "Error", !meta("viewport"), "Missing viewport metadata");
    const missing = $("img:not([alt])").length;
    if ($("img").length) test("Mobile & media", "Warning", !!missing, missing + " images without alt attributes");
    if (url.protocol === "https:") test("Mobile & media", "Warning", !!$('img[src^="http:"],script[src^="http:"],link[rel="stylesheet"][href^="http:"]').length, "HTTP assets on HTTPS page");
    const scripts = $('script[type="application/ld+json"]');
    test("Search appearance", "Notice", !scripts.length, "No JSON-LD detected");
    if (scripts.length) test("Search appearance", "Warning", scripts.toArray().some(el => {
      try { JSON.parse($(el).text()); return false; } catch { return true; }
    }), "Invalid JSON-LD syntax");
    for (const key of ["title","description","image"]) test("Search appearance", "Notice",
      !$('meta[property="og:' + key + '"]').attr("content")?.trim(), "Missing og:" + key);
    let internal = 0;
    const base = $("base").first().attr("href");
    let baseUrl = url.href;
    if (base) {
      try { baseUrl = new URL(base, url).href; } catch { /* Invalid base falls back to document URL. */ }
    }
    $("a[href]").each((_, el) => {
      const href = $(el).attr("href")?.trim();
      if (!href || href.startsWith("#")) return;
      try {
        const link = publicUrl(href, baseUrl);
        if (link.origin !== origin || link.pathname === url.pathname || /\.(pdf|zip|xml|png|webp|jpe?g|gif|svg|mp[34])$/i.test(link.pathname)) return;
        internal++;
        if (!link.search && queue.size < 500 && !visited.has(link.href) && !$(el).is('[rel~="nofollow" i]')) queue.add(link.href);
      } catch {}
    });
    test("Content", "Notice", !internal, "No outgoing links to other internal pages");
    return policy.getCrawlDelay(bot) ?? 0;
  }
  const delay = await inspect(start.href, true);
  const pending = queue.values();
  pending.next();
  let attempted = 1;
  while (attempted < limit && Date.now() < deadline) {
    const batch: string[] = [];
    while (batch.length < (delay ? 1 : 3) && attempted < limit) {
      const item = pending.next();
      if (item.done) break;
      batch.push(item.value);
      attempted++;
    }
    if (!batch.length) break;
    if (delay) {
      if (Date.now() + delay * 1000 >= deadline) { attempted--; break; }
      await new Promise(resolve => setTimeout(resolve, delay * 1000));
    }
    await Promise.all(batch.map(async target => {
      try { await inspect(target, false); }
      catch (e) { pages.push({url: target, status: e instanceof ScanError ? e.message : "Unavailable"}); }
    }));
  }
  if (html > 1) for (const [map, label] of [[titles, "title"], [descriptions, "meta description"]] as const)
    for (const urls of map.values()) for (const url of urls)
      check(url, "Metadata", "Warning", urls.length > 1, "Duplicate " + label + " across " + urls.length + " pages");
  let possible = 0, lost = 0, checks = 0;
  const categories = Array.from(groups, ([name, g]) => {
    possible += g.possible; lost += g.lost; checks += g.checks;
    return { name, score: Math.round(100 * (1 - g.lost / g.possible)) };
  });
  issues.sort((a,b) => weights[b.level] - weights[a.level] || a.label.localeCompare(b.label));
  return { start: start.href, date: new Date().toISOString(), html, pages, checks, issues, categories,
    unscanned: queue.size - attempted, score: Math.round(100 * (1 - lost / possible)) };
}
