import { readClientAccounts } from "@/lib/client/store";
import Link from "next/link";
import { planFor } from "@/lib/sites/plans";
import { readSites, readThemes } from "@/lib/sites/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sites & demos" };

export default async function EmployeeDemosPage({searchParams}:{searchParams:Promise<Record<string,string>>}) {
  const q = await searchParams;
  const assigned = new Set((await readClientAccounts()).map(c=>c.siteId));
  const [allSites, themes] = await Promise.all([readSites(), readThemes()]);
  const themesById = new Map(themes.map((theme) => [theme.id, theme]));
  const sites = allSites
    .filter(site => site.status !== "archived" && (site.isDemo || !assigned.has(site.id)))
    .filter(site => {
      const theme = themesById.get(site.themeId);
      return (!q.industry || theme?.industry===q.industry) && (!q.theme || theme?.name===q.theme) &&
        (!q.plan || (site.plan ?? "custom")===q.plan) && (!q.technology || (site.technology ?? "nextjs")===q.technology) &&
        (!q.availability || (site.isDemo ? "demo" : "available") === q.availability);
    })
    .sort((a, b) => Number(b.isDemo) - Number(a.isDemo) || a.business.name.localeCompare(b.business.name));

  return (
    <div className="employee-page">
      <header className="employee-page__head">
        <div>
          <p className="employee-eyebrow">Admin catalog</p>
          <h1>Sites &amp; demos</h1>
          <p>Browse demos and available sites. WordPress previews simulate the design.</p>
        </div>
      </header>
      <form className="employee-form">
      {Object.entries({industry:themes.map(t=>t.industry),theme:themes.map(t=>t.name),technology:["nextjs","wordpress-acf"],plan:["starter","growth","pro","custom"],availability:["available","demo"]}).map(([name,list])=>
        <label key={name}>{name} <select name={name} defaultValue={q[name]}><option value="">All</option>{Array.from(new Set(list)).map(v=>v && <option key={v}>{v}</option>)}</select></label>)}
        <button className="employee-button">Filter demos</button>
      </form>
      {sites.length === 0 ? (
        <section className="employee-panel">
          <p className="employee-empty">No sites have been created by the Master Admin yet.</p>
        </section>
      ) : (
        <div className="employee-demo-grid">
          {sites.map((site) => {
            const theme = themesById.get(site.themeId);
            const plan = planFor(site);
            return (
              <article className="employee-demo-card" key={site.id}>
                <img src={theme?.thumbnail || site.business.primaryImage} alt={site.business.primaryImageAlt} loading="lazy" style={{width:"100%",aspectRatio:2,objectFit:"cover"}}/>
                <div className="employee-demo-card__body">
                  <p className="employee-eyebrow">{site.business.category}</p>
                  <h2>{site.business.name}</h2>
                  <p>{site.business.address.city}{site.business.address.neighbourhood ? ` · ${site.business.address.neighbourhood}` : ""}</p>
                  <p>{plan.name}{theme ? ` · ${theme.name}` : ""}</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginTop: "0.4rem" }}>
                    <span className={`employee-badge employee-badge--${site.status}`}>{site.status}</span>
                    {site.isDemo && <span className="employee-badge employee-badge--published">Demo</span>}
                    {site.themeLocked && <span className="employee-badge employee-badge--draft">Theme finalized</span>}
                  </div>
                </div>
                <div className="employee-demo-card__actions">
                  <Link
                    className="employee-button employee-button--primary"
                    href={`/sites/${site.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Preview site ↗
                  </Link>
                </div>
              <p>{site.technology ?? "nextjs"} · {theme?.industry}</p>
                {!site.isDemo && <Link href={"/employee/clients/new?site="+site.id}>Select site</Link>}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
