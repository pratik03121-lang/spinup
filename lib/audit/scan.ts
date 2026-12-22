import { lookup } from "node:dns/promises";
import { gunzipSync } from "node:zlib";
import http from "node:http";
import https from "node:https";
import ipaddr from "ipaddr.js";
import robotsParser from "robots-parser";
import { load } from "cheerio/slim";

import { weights, type Batch, type Detail, type Issue, type Severity, type Task } from "./report";

const bot = "SpinupSEO";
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
      res.on("end", () => {
        try {
          const bytes = Buffer.concat(chunks);
          const content = bytes[0]===31 && bytes[1]===139 ? gunzipSync(bytes,{maxOutputLength:8_000_000}) : bytes;
          resolve({status, body:content.toString("utf8"), type:res.headers["content-type"] ?? "",
            robots:String(res.headers["x-robots-tag"] ?? ""),location:res.headers.location});
        } catch { reject(new ScanError("Compressed response unreadable or too large.")); }
      });
    }).on("error", reject);
  });
}

export async function scanBatch(tasks: Task[], initial: boolean, get = request): Promise<Batch> {
  if (!tasks.length || tasks.length > 5 || (initial && tasks.length !== 1)) throw new ScanError("Invalid scan batch.");
  const input = tasks[0].url;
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
  const links: Task[] = [], details: Detail[] = [];
  const pages: Batch["pages"] = [];
  let origin = start.origin, delay = 0;
  function discover(raw:string, base:string, sitemap=false) {
    try {
      const link = publicUrl(raw,base);
      if (link.origin !== origin) return false;
      for (const key of [...link.searchParams.keys()]) if (/^(utm_.*|fbclid|gclid)$/i.test(key)) link.searchParams.delete(key);
      if (!sitemap && /\.(pdf|zip|xml|png|webp|jpe?g|gif|svg|mp[34]|css|js|woff2?)$/i.test(link.pathname)) return false;
      links.push({url:link.href,sitemap});
      return true;
    } catch { return false; }
  }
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
        delay = Math.max(delay,policy.getCrawlDelay(bot) || 0);
      }
      if (policy.isDisallowed(url.href, bot)) throw new ScanError("Blocked by robots.txt");
      const reply = await get(url, deadline);
      if (![301,302,303,307,308].includes(reply.status) || !reply.location) return { url, reply, policy };
      if (!first) return {url,reply,policy};
      url = publicUrl(reply.location, url.href);
    }
    throw new ScanError("Redirect limit exceeded");
  }

  async function inspect(target: string, first: boolean, sitemap: boolean) {
    const { url, reply, policy } = await fetchPage(publicUrl(target), first);
    if (first) origin = url.origin;

    const { status, body, type } = reply;
    const ok = status >= 200 && status < 300;
    if (first && (!ok || !/html/i.test(type))) throw new ScanError("No readable HTML at this address (HTTP " + status + ").");
    const row = {url:target, sitemap, status:String(status) + (target !== url.href ? " → " + url.href : "")};
    if (status >= 300 && status < 400 && reply.location) {
      const destination = publicUrl(reply.location,url.href);
      row.status += " → " + destination.href;
      if (!discover(destination.href,url.href,sitemap)) row.status += " (outside scope)";
      pages.push(row);
      check(url,"Crawlability","Error",destination.href===url.href,"Self-redirect");
      return;
    }
    if (sitemap) {
      const xml = load(body,{xml:true});
      const entries = xml("url > loc, sitemap > loc");
      let outside = 0;
      entries.each((_,el)=>{
        if (!discover(xml(el).text().trim(),url.href,xml(el).parent().is("sitemap"))) outside++;
      });
      row.status += " · " + entries.length + " entries · " + outside + " excluded";
      pages.push(row);
      check(url,"Crawlability","Warning",!ok || !entries.length,"Sitemap unavailable or contains no URL entries");
      if (entries.length) check(url,"Crawlability","Warning",!!outside,outside+" sitemap entries outside crawl scope or invalid");
      return;
    }
    if (details.some(d=>d.url===url.href)) { pages.push(row); return; }
    if (ok && !/html/i.test(type)) row.status += " · Non-HTML";
    if (ok && /html/i.test(type) && !body.trim()) throw new ScanError("Empty HTML response");
    pages.push(row);
    check(url, "Crawlability", "Error", !ok, "HTTP " + status + " response");
    if (!ok || !/html/i.test(type)) return;

    if (first) {
      const maps = policy.getSitemaps();
      const valid = maps.filter(loc=>discover(loc,url.href,true));
      if (!valid.length) discover("/sitemap.xml",url.href,true);
      if (maps.length) check(url,"Crawlability","Warning",valid.length !== maps.length,"Sitemap declaration outside crawl origin or invalid");
      check(url, "Crawlability", "Notice", !policy.getSitemaps().length, "No sitemap declared in robots.txt");
      check(url, "Crawlability", "Error", url.protocol !== "https:", "Website served over HTTP");
    }
    const $ = load(body);
    const test = (category: string, level: Severity, failed: boolean, label: string) => check(url, category, level, failed, label);
    const meta = (name: string) => $('meta[name="' + name + '" i]').first().attr("content")?.trim() || "";
    const title = $("title").not("svg title").first().text().trim(), desc = meta("description");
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
    $("a[href],area[href]").each((_,el)=>{
      const href = $(el).attr("href")?.trim();
      if (!href || href.startsWith("#") || $(el).is('[rel~="nofollow" i]')) return;
      if (discover(href,baseUrl) && links.at(-1)?.url !== url.href) internal++;
    });
    test("Content","Notice",!internal,"No outgoing links to other internal pages");
    const fields: Detail["fields"] = [];
    function field(label:string,value?:string) { fields.push([label,value?.trim() || "Missing"]); }
    const tags = (selector:string) => $(selector).toArray().map(el=>{
      const copy = $(el).clone();
      copy.find("br").replaceWith(" ");
      return copy.text().replace(/\s+/g," ").trim();
    });
    field("HTTP status",String(status));
    field("Title ("+title.length+")",title);
    field("Description ("+desc.length+")",desc);
    for (const extra of tags("title:not(svg title)").slice(1)) field("Additional title", extra);
    $('meta[name="description" i]').slice(1).each((_,el)=>field("Additional description",$(el).attr("content")));
    const canonical = canon.attr("href")?.trim();
    field("Canonical",canonical);
    field("Robots",meta("robots"));
    if (reply.robots) field("X-Robots-Tag",reply.robots);
    if (meta("googlebot")) field("Googlebot",meta("googlebot"));
    field("Language",$("html").attr("lang"));
    field("Viewport",meta("viewport"));
    field("Internal links",String(internal));
    field("JSON-LD blocks",String(scripts.length));
    for (const tag of ["h1","h2","h3","h4","h5","h6"]) {
      const headings = tags(tag);
      if (headings.length || tag==="h1") field(tag.toUpperCase()+" ("+headings.length+")",headings.join(" | "));
    }
    function invalid(value:string) {
      try {
        const parsed = publicUrl(value);
        return parsed.hostname.endsWith(".localhost") || parsed.hostname.endsWith(".local") ||
          (ipaddr.isValid(parsed.hostname) && !permitted(parsed.hostname));
      } catch { return true; }
    }
    if (canonical) test("Crawlability","Error",invalid(canonical),"Canonical is not an absolute public URL");
    const social = new Set<string>();
    $("meta").each((_,el)=>{
      const name = ($(el).attr("property") || $(el).attr("name") || "").toLowerCase();
      if (!/^(og:|twitter:|keywords$|author$|title$)/.test(name)) return;
      const value = $(el).attr("content")?.trim() || "";
      field(name,value);
      social.add(name);
      if (value && /^(og:url|og:image(:url|:secure_url)?|twitter:image)$/.test(name))
        test("Search appearance","Warning",invalid(value),name+" is not an absolute public URL");
    });
    for (const key of ["og:title","og:description","og:url","og:image","og:image:alt","twitter:card","twitter:image"])
      if (!social.has(key)) field(key);
    const images = $("img").toArray().map(el=>{
      const img = $(el), raw = img.attr("data-src") || img.attr("src") || img.attr("srcset")?.split(" ")[0];
      let src = "Missing";
      if (raw) {
        try {
          const u = new URL(raw,baseUrl);
          src = u.protocol === "data:" ? "Embedded image" : u.href;
        } catch { src = raw; }
      }
      return { src, alt:img.attr("alt")?.trim() ?? "Missing", title:img.attr("title")?.trim() ?? "Missing" };
    });
    details.push({url:url.href,title,description:desc,fields,images});
  }
  for (const task of tasks) {
    if (pages.length && (delay || Date.now() >= deadline || JSON.stringify({links,details}).length > 550000)) break;
    const target = initial ? start : publicUrl(task.url);
    if (target.origin !== origin) throw new ScanError("Mixed crawl origins.");
    try { await inspect(target.href, initial, !!task.sitemap); }
    catch (e) {
      if (initial) throw e;
      pages.push({url:target.href,sitemap:!!task.sitemap,status:e instanceof ScanError ? e.message : "Unavailable"});
    }
  }
  return {origin,start:start.href,delay,issues,links,details,pages,groups:[...groups]};
}
