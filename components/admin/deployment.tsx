import { saveDeployment } from "@/app/admin/deployment";
import { checks, provisioning } from "@/lib/sites/deployment";
import { blockers, revision, launchIssues, developmentStage } from "@/lib/export/content";
import { planFor, technologyLabels } from "@/lib/sites/plans";
import type { Site, Theme } from "@/lib/sites/types";
import { SubmitButton } from "./fields";

export function Deployment({site,theme,result}:{site:Site; theme:Theme; result?:string}) {
  const config = site.deployment;
  const problems = blockers(site,theme);
  const version = revision(site,theme);
  const approved = config?.readyRevision === version && !problems.length && theme.exportEnabled !== false;
  const wp = site.technology === "wordpress-acf";
  return <section className="admin-panel">
    <h2>{site.business.name} · {site.clientName}</h2>
    <p>{planFor(site).name} · {technologyLabels[site.technology ?? "nextjs"]} · {theme.name} · {site.status}</p>
    <p>Edited {site.updatedAt} · {site.domains.join(", ") || "No mapped domain"}</p>
    <a href={"/sites/"+site.slug} target="_blank" rel="noreferrer">Preview website ↗</a> · <a href="?tab=settings">Publishing settings</a>
    {result && <p role="status">{result==="media" ? "Media unavailable or unsupported. Check local raster assets and the 32 MB limit." : result==="pending" ? "Review outstanding checks below." : "Deployment details saved."}</p>}
    <form action={saveDeployment} className="admin-form">
      <input type="hidden" name="id" value={site.id}/><input type="hidden" name="theme" value={theme.id}/><input type="hidden" name="revision" value={version}/>
      <h3>CMS configuration &amp; manual provisioning</h3>
      <div className="admin-form__grid">
      {(["website","dashboard","preview","provider"] as const).map(k=><label key={k}>{k==="dashboard" ? (wp?"WordPress admin URL":"CMS URL") : k}
        <input className="admin-input" name={k} type={k==="provider"?"text":"url"} pattern={k==="provider"?undefined:"https://.+"} defaultValue={config?.[k]}/></label>)}
      </div>
      {site.plan==="pro" && <label>Hosted store URL<input className="admin-input" type="url" pattern="https://.+" name="merchant" defaultValue={config?.merchant}/></label>}
      <label>Launch notes · private<textarea className="admin-input" name="notes" defaultValue={config?.notes}/></label>
      <fieldset><legend>Confirmed by administrator</legend><div className="admin-form__grid">
      {provisioning.filter(k=>wp || !["WordPress","Theme","ACF","WooCommerce"].includes(k)).map(k=>
        <label key={k}><input type="checkbox" name="completed" value={k} defaultChecked={config?.completed.includes(k)}/> {k}</label>)}
      </div></fieldset>
      <fieldset><legend>Source review</legend><div className="admin-form__grid">
      {checks.map(k=><label key={k}><input type="checkbox" name="checks" value={k} defaultChecked={config?.checks.includes(k)}/> {k}</label>)}
      </div></fieldset>
      <label><input type="checkbox" name="clientDownload" defaultChecked={config?.clientDownload}/> Allow assigned clients to download approved source</label>
      <p>Saving invalidates approval. Approval is for portable source only. Installation, payments and production launch require separate verification.</p>
      <div className="admin-actions"><SubmitButton>Save configuration</SubmitButton>
      <button className="admin-button" name="action" value="ready">Approve current source</button></div>
    </form>
    <h3>{developmentStage(site,theme)}</h3>
    {site.status==="draft" && <p>Launch review · {launchIssues(site,theme).join(" · ") || "Review publishing settings"}</p>}
    <h3>{approved ? "Source approved" : "Review required"}</h3>
    <p>{theme.exportEnabled === false ? "Exports disabled by theme." : problems.join(" · ")}</p>
    <form method="post" action={"/api/export/"+site.id} className="admin-actions">
      {["source","content","media","guide"].map(k=><button key={k} name="kind" value={k} disabled={!approved} className="admin-button">Generate &amp; download {k}</button>)}
    </form>
    <h3>Generation history</h3>
    {(site.exports ?? []).map(item=><p key={item.date}>{item.date} · {item.kind} · {item.revision.slice(0,10)}</p>)}
  </section>
}
