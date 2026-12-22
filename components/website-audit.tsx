"use client";

import { useState } from "react";
import { scanWebsite } from "@/app/audit-action";
import type { Audit } from "@/lib/audit/scan";
import styles from "./website-audit.module.css";

export function WebsiteAudit() {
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
        const result = await scanWebsite(url);
        if (result.report) setAudit(result.report);
        else setError(result.error);
      } catch { setError("Scan interrupted. Check your session and retry."); }
      finally { setBusy(false); }
    }}>
      <div><h2>Website SEO audit</h2><small>Public HTML · Up to 20 URLs · PDF included</small></div>
      <input required name="url" maxLength={1024} aria-label="Public website URL" placeholder="https://example.com" inputMode="url" disabled={busy}/>
      <button className={styles.primary} disabled={busy || saving}>{busy ? "Scanning…" : "Scan website"}</button>
    </form>
    {busy && <p role="status">Checking pages, links and metadata…</p>}
    {error && <p role="alert" className={styles.problem}>{error}</p>}
    {audit && <div className={styles.report}>
      <div className={styles.line}><div><h2>{new URL(audit.start).hostname}</h2>
        <small>{audit.html} HTML {audit.html === 1 ? "page" : "pages"} · {audit.checks} checks · {new Date(audit.date).toLocaleString()}</small></div>
        <button className={styles.primary} disabled={saving} onClick={() => download(audit)}>{saving ? "Preparing…" : "Download full PDF ↓"}</button>
      </div>
      <div className={styles.charts}>
        <div className={styles.ring} style={{background: 'conic-gradient(#5146e5 '+audit.score+'%, #e7e9f6 0)'}}>
          <div><strong>{audit.score}</strong>Health / 100</div>
        </div>
        <div><small>Available improvement</small><h2>+{100-audit.score} points</h2>
          <small>Maximum audit gain if every flagged check passes. No traffic or ranking forecast.</small></div>
        <div>{audit.categories.map(c => <div key={c.name} className={styles.bar}>
          <span>{c.name}</span><div><i style={{width:c.score+"%"}}/></div><b>{c.score}%</b></div>)}</div>
      </div>
      <small>Health is the percentage of weighted checks passed. Errors weigh 5, warnings 2 and notices 1. Only sampled responses count. {audit.unscanned > 0 && audit.unscanned+" queued URLs remained untested."}</small>
      <div className={styles.filters}>{["All","Error","Warning","Notice"].map(level =>
        <button key={level} aria-pressed={filter === level} onClick={() => setFilter(level)}>
          {level === "All" ? "All issues" : level+"s"} · {audit.issues.filter(i => level === "All" || i.level === level).length}
        </button>)}</div>
      <div className={styles.list}>{findings?.length ? findings.map((i,index) =>
        <div className={styles.row} key={index}><b data-level={i.level}>{i.level}</b><div>{i.label}<small>{i.url}</small></div><small>{i.category}</small></div>)
        : <p>No matching issues in this sample.</p>}</div>
      <details><summary>Scan coverage · {audit.start}</summary>
        {audit.pages.map(p => <p key={p.url}>{p.url} · {p.status}</p>)}
      </details>
    </div>}
  </section>;
}
