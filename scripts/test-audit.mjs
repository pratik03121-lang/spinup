import assert from "node:assert/strict";
import { crawl } from "../lib/audit/report.ts";
import { scanBatch, publicUrl, permitted } from "../lib/audit/scan.ts";
import { auditPdf } from "../lib/audit/pdf.ts";

for (const host of ["127.0.0.1","10.1.1.2","169.254.169.254","192.168.1.4","168.63.129.16","::1"]) assert.equal(permitted(host), false);
for (const url of ["file:///etc","https://user@example.com","http://example.com:8080"]) assert.throws(() => publicUrl(url));
const fixture = async url => {
  const path = url.pathname;
  if (path === "/robots.txt") return {status:200,body:"User-agent: *\nDisallow: /private"};
  if (path === "/private") throw Error("Forbidden");
  const links = ["/private","/broken",...Array.from({length:22},(_,i)=>"/page-"+i)];
  return { status:path === "/broken" ? 404 : 200, type:"text/html", body:
    '<html><head><title>Example</title></head><body><img src="logo.jpg">'+links.map(h=>'<a href="'+h+'">Visit</a>').join("")+'</body></html>' };
};
const report = await crawl("example.com", (tasks,first)=>scanBatch(tasks,first,fixture));
assert.equal(report.html, 23);
assert.equal(report.pages.length,26);
assert.equal(report.unscanned,0);
assert.ok(report.pages.some(p=>p.status === "Blocked by robots.txt"));
for (const name of ["Duplicate title","HTTP 404","without alt","Missing viewport"]) assert.ok(report.issues.some(i=>i.label.includes(name)));
const nested = async url=>{
  const ok = (body,type="text/html")=>({body,type,status:200});
  if (url.pathname==="/robots.txt") return ok("Sitemap: https://example.com/index.xml","text/plain");
  if (url.pathname==="/index.xml") return ok("<sitemapindex><sitemap><loc>https://example.com/page.xml</loc></sitemap></sitemapindex>","application/xml");
  if (url.pathname==="/page.xml") return ok("<urlset><url><loc>https://example.com/orphan</loc></url></urlset>","application/xml");
  return ok('<html lang="en"><title>'+url.href+'</title><meta name="description" content="Real text"><meta property="og:image" content="http://localhost:3000/image"><h1>Page</h1><img src="/img.jpeg" alt="Real alt" title="Image title"><a href="/?page=2&utm_source=abc">next</a></html>');
};
const site = await crawl("example.com",(tasks,first)=>scanBatch(tasks,first,nested));
assert.equal(site.html,3);
assert.ok(site.details.some(d=>d.url.endsWith("/orphan")));
assert.equal(site.details[0].images[0].alt,"Real alt");
assert.equal(site.details[0].images[0].title,"Image title");
assert.equal(site.details[0].description,"Real text");
assert.ok(site.issues.some(i=>i.label.includes("og:image is not")));
assert.ok(site.score<100);
const pdf = auditPdf(report);
assert.ok(pdf.getNumberOfPages()>3);
assert.ok(pdf.output().startsWith("%PDF"));
console.log("Audit and PDF checks passed",report.score,pdf.getNumberOfPages());
