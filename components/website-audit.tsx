"use client";

import { useRef, useState } from "react";
import { scanWebsite } from "@/app/audit-action";
import { crawl, type Audit } from "@/lib/audit/report";
import styles from "./website-audit.module.css";

export function WebsiteAudit() {
  const stop = useRef(false);
  const [progress, setProgress] = useState("");
  const [search, setSearch] = useState("");
  const [audit, setAudit] = useState<Audit>();
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");
  async function download(report: Audit) {
    setSaving(true);
    setError("");
    try {
      const { auditPdf } = await import("@/lib/audit/pdf");
      auditPdf(report).save("SPINUP-" + new URL(report.start).hostname + "-SEO.pdf");
    } catch { setError("PDF export failed. Please retry the download."); }
    finally { setSaving(false); }
  }
  const findings = audit?.issues.filter(i => filter === "All" || i.level === filter);
  return <section className={styles.audit} aria-label="Website SEO audit">
    <form className={styles.form} onSubmit={async e => {
      e.preventDefault();
      const url = String(new FormData(e.currentTarget).get("url"));
      setBusy(true); setError(""); setAudit(undefined); setFilter("All");
      try {
        stop.current = false;
        setSearch(""); setProgress("Reading the starting page…");
        const report = await crawl(url, async (tasks,first) => {
          const result = await scanWebsite(tasks,first);
          if (!result.report) { setError(result.error); throw new Error("Scan failed"); }
          return result.report;
        }, (done,total)=>setProgress(done+" of "+total+" discovered URLs processed"),()=>stop.current);
        setAudit(report);
      } catch { setError(e=>e || "Scan interrupted. Check your session and retry."); }
      finally { setBusy(false); }
    }}>
      <div><h2>Website SEO audit</h2><small>Internal links · XML sitemaps · Page details</small></div>
      <input required name="url" maxLength={1024} aria-label="Public website URL" placeholder="https://example.com" inputMode="url" disabled={busy}/>
      <button className={styles.primary} disabled={busy || saving}>{busy ? "Scanning…" : "Scan website"}</button>
    </form>
    {busy && <div className={styles.line}><p role="status">{progress}</p><button type="button" className={styles.primary} onClick={()=>{stop.current=true;setProgress("Finishing this batch…");}}>Stop &amp; show results</button></div>}
    {error && <p role="alert" className={styles.problem}>{error}</p>}
    {audit && <div className={styles.report}>
      <div className={styles.line}><div><h2>{new URL(audit.start).hostname}</h2>
        <small>{audit.html} HTML {audit.html === 1 ? "page" : "pages"} · {audit.images} images · {audit.checks} checks · {new Date(audit.date).toLocaleString()}</small></div>
        <button className={styles.primary} disabled={saving} onClick={() => download(audit)}>{saving ? "Preparing…" : "Download full PDF ↓"}</button>
      </div>
      <div className={styles.charts}>
        <div className={styles.ring} style={{background: 'conic-gradient(#5146e5 '+audit.score+'%, #e7e9f6 0)'}}>
          <div><strong>{audit.score}</strong>Health / 100</div>
        </div>
        <div><small>Available improvement</small><h2>+{audit.gain} points</h2>
          <small>Maximum audit gain if every flagged check passes. No traffic or ranking forecast.</small></div>
        <div>{audit.categories.map(c => <div key={c.name} className={styles.bar}>
          <span>{c.name}</span><div><i style={{width:c.score+"%"}}/></div><b>{c.score}%</b></div>)}</div>
      </div>
      <small>Health is the percentage of weighted checks passed. Errors weigh 5, warnings 2 and notices 1. Only tested responses count. Scores are rounded to one decimal and 100 requires zero findings. {audit.unscanned > 0 && audit.unscanned+" queued URLs remained untested."}</small>
      <div className={styles.filters}>{["All","Error","Warning","Notice"].map(level =>
        <button key={level} aria-pressed={filter === level} onClick={() => setFilter(level)}>
          {level === "All" ? "All issues" : level+"s"} · {audit.issues.filter(i => level === "All" || i.level === level).length}
        </button>)}</div>
      <div className={styles.list}>{findings?.length ? findings.map((i,index) =>
        <div className={styles.row} key={index}><b data-level={i.level}>{i.level}</b><div>{i.label}<small>{i.url}</small></div><small>{i.category}</small></div>)
        : <p>No matching issues in this sample.</p>}</div>
      <section className={styles.inventory}>
        <div className={styles.line}><h2>Page details · {audit.html}</h2>
          <input type="search" placeholder="Filter by URL or title" aria-label="Filter pages" value={search} onChange={e=>setSearch(e.target.value)}/>
        </div>
        <small>Expand a page for metadata, headings and image attributes. The PDF includes all pages.</small>
        {audit.details.filter(d=>(d.url+" "+d.title).toLowerCase().includes(search.toLowerCase())).map((d,index)=>
          <details key={d.url+index} open={index===0}>
            <summary><strong>{d.title || "Untitled page"}</strong><small>{d.url} · {d.images.length} images · {audit.issues.filter(i=>i.url===d.url).length} issues</small></summary>
            {audit.issues.filter(i=>i.url===d.url).map((issue,i)=><div className={styles.row} key={i}><b data-level={issue.level}>{issue.level}</b><span>{issue.label}</span></div>)}
            <dl>{d.fields.map(([key,value],i)=><div key={i}><dt>{key}</dt><dd data-missing={value==="Missing"}>{value}</dd></div>)}</dl>
            {d.images.map((img,i)=><div className={styles.photo} key={i}>
              <b>Image {i+1}</b><small>{img.src}</small>
              <dl><div><dt>Alt text</dt><dd>{img.alt || "Empty"}</dd></div>
              <div><dt>Image title</dt><dd>{img.title || "Empty"}</dd></div></dl>
            </div>)}
          </details>)}
      </section>
      <details><summary>Scan coverage · {audit.start}</summary>
        {audit.pages.map(p => <p key={p.url}>{p.sitemap && "Sitemap · "}{p.url} · {p.status}</p>)}
      </details>
    </div>}
  </section>;
}
