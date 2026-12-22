import assert from "node:assert/strict";
import { scan, publicUrl, permitted } from "../lib/audit/scan.ts";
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
const report = await scan("example.com", fixture);
assert.equal(report.html, 18);
assert.equal(report.pages.length,20);
assert.equal(report.unscanned,5);
assert.ok(report.pages.some(p=>p.status === "Blocked by robots.txt"));
for (const name of ["Duplicate title","HTTP 404","without alt","Missing viewport"]) assert.ok(report.issues.some(i=>i.label.includes(name)));
const pdf = auditPdf(report);
assert.ok(pdf.getNumberOfPages()>3);
assert.ok(pdf.output().startsWith("%PDF"));
console.log("Audit and PDF checks passed",report.score,pdf.getNumberOfPages());
