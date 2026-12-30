import { developmentStage } from "@/lib/export/content";
import { readClientAccounts } from "@/lib/client/store";
import Link from "next/link";
import { readInbox, readSites, readThemes, listMedia, siteBaseUrl } from "@/lib/sites/store";
import { buildSeoReport } from "@/lib/sites/seo-report";
import { getThemeOrFallback } from "@/lib/sites/store";

export const dynamic = "force-dynamic";

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export default async function AdminDashboardPage() {
  const [sites, themes, media] = await Promise.all([readSites(), readThemes(), listMedia()]);
  const clients = await readClientAccounts();
  const published = sites.filter((site) => site.status === "published").length;
  const drafts = sites.filter((site) => site.status === "draft").length;
  const mapped = sites.filter((site) => site.domains.length > 0).length;
  const recent = [...sites]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);

  const resolvedThemes = await Promise.all(sites.map((site) => getThemeOrFallback(site.themeId)));
  const unpublished = sites.filter((site) => site.status !== "published").length;
  const newLeads = (await Promise.all(sites.map((site) => readInbox(site.id))))
    .flat().filter((lead) => lead.status === "new").length;
  const lowSeo = sites.filter((site, i) => buildSeoReport(site, resolvedThemes[i].tokens).score < 55).length;
  const domainProblems = sites.filter((site) => site.domains.some((d) => d.endsWith(".localhost") || /[\s/:]/.test(d))).length;

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Overview</p>
          <h1 className="admin-title">Platform overview</h1>
          <p className="admin-subtitle">
            Monitor client sites, publishing status, themes and media from one workspace.
          </p>
        </div>
        <div className="admin-actions">
          <Link href="/admin/sites/new" className="admin-button admin-button--primary">
            New site
          </Link>
          <Link href="/admin/themes/new" className="admin-button">
            New theme
          </Link>
        </div>
      </header>
      <nav className="admin-actions" aria-label="Clients by technology">
        {["nextjs","wordpress-acf"].map(tech => <Link className="admin-button" href={"/admin/sites?technology="+tech} key={tech}>{sites.filter(s => (s.technology ?? "nextjs") === tech).length} {tech} sites</Link>)}
        {["Theme selected","Content pending","Under development","Under review","Ready for launch","Published"].map(stage=><Link className="admin-button" key={stage} href={"/admin/sites?stage="+encodeURIComponent(stage)}>
          {stage} ({sites.filter((s,i)=>developmentStage(s,resolvedThemes[i],clients.find(c=>c.siteId===s.id)?.launchStage)===stage).length})
        </Link>)}
        {["starter","growth","pro"].flatMap(plan => (plan==="starter"?["nextjs"]:["nextjs","wordpress-acf"]).map(tech =>
          <Link key={plan+tech} className="admin-button" href={"/admin/clients?plan="+plan+"&technology="+tech}>
            {plan} · {tech} ({clients.filter(c => sites.some(s=>s.id===c.siteId && s.plan===plan && (s.technology ?? "nextjs")===tech)).length})
          </Link>))}
      </nav>

      <section className="admin-stats" aria-label="Platform statistics">
        <div className="admin-stat">
          <span className="admin-stat__label">Sites</span>
          <strong className="admin-stat__value">{sites.length}</strong>
          <span className="admin-stat__meta">{published} published · {drafts} draft</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat__label">Themes</span>
          <strong className="admin-stat__value">{themes.length}</strong>
          <span className="admin-stat__meta">
            {themes.filter((theme) => theme.builtIn).length} built-in ·{" "}
            {themes.filter((theme) => !theme.builtIn).length} custom
          </span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat__label">Domains</span>
          <strong className="admin-stat__value">{mapped}</strong>
          <span className="admin-stat__meta">sites with a mapped hostname</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat__label">Media</span>
          <strong className="admin-stat__value">{media.length}</strong>
          <span className="admin-stat__meta">
            {media.filter((item) => item.group === "uploads").length} uploaded ·{" "}
            {media.filter((item) => item.group === "images").length} stock
          </span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat__label">Needs attention</span>
          <strong className="admin-stat__value">{unpublished}</strong>
          <span className="admin-stat__meta">unpublished sites · <Link href="/admin/sites">review</Link></span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat__label">New leads</span>
          <strong className="admin-stat__value">{newLeads}</strong>
          <span className="admin-stat__meta"><Link href="/admin/inbox">open inbox</Link></span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat__label">Low SEO</span>
          <strong className="admin-stat__value">{lowSeo}</strong>
          <span className="admin-stat__meta">sites scoring under 55 · <Link href="/admin/seo-audit">audit</Link></span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat__label">Domain issues</span>
          <strong className="admin-stat__value">{domainProblems}</strong>
          <span className="admin-stat__meta">localhost or invalid hostnames</span>
        </div>
      </section>

      <div className="admin-columns">
        <section className="admin-panel">
          <div className="admin-panel__head">
            <h2>Recent sites</h2>
            <Link href="/admin/sites" className="admin-text-link">
              All sites →
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="admin-empty">No sites yet. Create the first one.</p>
          ) : (
            <ul className="admin-recent">
              {recent.map((site, index) => {
                const theme = resolvedThemes[sites.findIndex((entry) => entry.id === site.id)];
                return (
                  <li key={site.id}>
                    <div>
                      <Link href={`/admin/sites/${site.id}`} className="admin-recent__name">
                        {site.business.name}
                      </Link>
                      <p className="admin-recent__meta">
                        {theme?.name ?? "Theme removed"} · {site.pages.length} pages ·{" "}
                        {site.domains[0] ?? "no domain"}
                      </p>
                    </div>
                    <div className="admin-recent__right">
                      <span className={`admin-pill admin-pill--${site.status}`}>{site.status}</span>
                      <span className="admin-recent__date">{formatDate(site.updatedAt)}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="admin-panel">
          <div className="admin-panel__head">
            <h2>Launch checklist</h2>
          </div>
          <ol className="admin-checklist">
            <li>Create a site and choose a design theme.</li>
            <li>Replace placeholder copy, photography, hours and contact data.</li>
            <li>Edit each page in the page editor and add or reorder sections.</li>
            <li>Set the client plan, check the CTA band and review the SEO report.</li>
            <li>Map the client hostname and set the status to published.</li>
          </ol>
          <p className="admin-hint">
            Connect DNS and HTTPS through your host, then publish in Site settings.
            Domain, content and theme changes take effect on the next request.
          </p>
        </section>
      </div>

      <section className="admin-panel">
        <div className="admin-panel__head">
          <h2>Site directory</h2>
          <Link href="/admin/sites/new" className="admin-text-link">
            Add a site →
          </Link>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">Site</th>
                <th scope="col">Theme</th>
                <th scope="col">Status</th>
                <th scope="col">Domain</th>
                <th scope="col">Updated</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {sites.map((site, index) => (
                <tr key={site.id}>
                  <td>
                    <Link href={`/admin/sites/${site.id}`} className="admin-table__strong">
                      {site.business.name}
                    </Link>
                    <span className="admin-table__sub">{site.clientName}</span>
                  </td>
                  <td data-label="Theme">{resolvedThemes[index]?.name ?? "—"}</td>
                  <td data-label="Status">
                    <span className={`admin-pill admin-pill--${site.status}`}>{site.status}</span>
                  </td>
                  <td data-label="Domain">
                    {site.domains[0] ? (
                      <span className="admin-mono">{site.domains[0]}</span>
                    ) : (
                      <span className="admin-muted">Not mapped</span>
                    )}
                    {site.domains[0] && (
                      <span className="admin-table__sub">{siteBaseUrl(site).replace("https://", "")}</span>
                    )}
                  </td>
                  <td data-label="Updated">{formatDate(site.updatedAt)}</td>
                  <td className="admin-table__actions" data-label="Actions">
                    <Link href={`/admin/sites/${site.id}`} className="admin-text-link">
                      Edit
                    </Link>
                    <Link href={`/sites/${site.slug}`} className="admin-text-link">
                      Preview
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
