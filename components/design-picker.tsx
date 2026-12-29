"use client";
import { logos } from "./technology-logos";
import { sampleFor } from "@/lib/sites/theme-sample";
import type { Theme } from "@/lib/sites/types";
import { useState } from "react";
import { plans, technologyLabels, themeTechnologies, themesForPlan, type PlanKey, type ThemeTechnology, type ThemeTier } from "@/lib/sites/plans";

type Design = { id: string; name: string; industry?: Theme["industry"]; tier?: ThemeTier; technology?: ThemeTechnology; active?: boolean; thumbnail?: string };
export function DesignPicker({ themes, plan, value, select, initial, business, employee, recommended, preferred }: {
  themes: Design[]; plan: PlanKey; value: string; select: (id: string) => void; initial?: ThemeTechnology; business?: string; employee?: boolean; recommended?: string; preferred?: string;
}) {
  const [technology, setTechnology] = useState(initial);
  const [industry, setIndustry] = useState((plan==="growth" || plan==="pro") ? recommended ?? "" : "");
  const options = themesForPlan(themes, plan, technology);
  const filtered = options.filter(t => !industry || t.industry === industry);
  const chosen = filtered.find(t => t.id === value);
  const advanced = plan === "growth" || plan === "pro";
  return <div className="design-picker">
    {advanced && <fieldset><legend>Which technology do you prefer for your website?</legend>
      <div className="design-options">{themeTechnologies.map(key => <label key={key}>
        <input type="radio" name="technology" required value={key} checked={technology === key}
          onChange={() => { setTechnology(key);
            const options=themesForPlan(themes,plan,key);
            select(!technology && options.some(t=>t.id===preferred && (!industry || t.industry===industry)) ? preferred! : ""); }} />
        <strong><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d={logos[key]}/></svg> {technologyLabels[key]}</strong>
        <small>{key === "nextjs" ? "Next.js components, responsive rendering and an independent CMS." : "Custom PHP theme, editable fields and the WordPress dashboard."}
        {plan === "pro" && (key === "nextjs" ? " · External checkout required" : " · WooCommerce")}</small>
      </label>)}</div>
    </fieldset>}
    {advanced && !technology ? <p role="status">Choose a technology to see compatible themes.</p> : <>
      <label>Industry <select className="admin-input" value={industry} onChange={event => { setIndustry(event.target.value); select(""); }}>
        <option value="">All industries</option>
        {Array.from(new Set(options.map(t => t.industry))).map(i => i && <option key={i}>{i}</option>)}
      </select></label>
      <label>Design theme <select className="admin-input" required name="themeId" value={chosen?.id ?? ""} onChange={event => select(event.target.value)}>
        <option value="">Choose a design…</option>
        {filtered.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select></label>
      {advanced && <div className="design-options">{filtered.map(t => <article key={t.id} data-selected={value===t.id}>
        <img loading="lazy" alt="" src={t.thumbnail || sampleFor(t).cover.src}/>
        <small>{plans[plan].tier} · {technologyLabels[technology ?? "nextjs"]} · {t.industry ?? "General"}</small>
        <strong>{t.name}</strong>
        <a href={(employee?"/employee/preview/":"/admin/preview/")+encodeURIComponent(t.id)} target="_blank" rel="noreferrer">{technology==="wordpress-acf"?"Design simulation":"Preview"} ↗</a>
        <button type="button" aria-pressed={value===t.id} onClick={()=>select(t.id)}>{value===t.id?"Selected":"Select design"}</button>
      </article>)}</div>}
      {!filtered.length && <p role="status">No active designs match these choices. Change the filter or ask an administrator to add a design.</p>}
      {chosen && <aside key={chosen.id}>
        {chosen.thumbnail && <img width="140" src={chosen.thumbnail} alt="" />}
        <strong>{business && business+" · "} {plans[plan].name} · {technologyLabels[technology ?? "nextjs"]} · {chosen.name}</strong>
        <p>{plans[plan].description}</p>
        <a href={(employee?"/employee/preview/":"/admin/preview/") + encodeURIComponent(chosen.id)} target="_blank" rel="noreferrer">Preview design ↗</a>
        {technology === "wordpress-acf" && " · Design simulation only"}
        {business && advanced && <label><input type="checkbox" name="confirmation" value={chosen.id} required /> Confirm this client selection</label>}
      </aside>}
    </>}
  </div>;
}
