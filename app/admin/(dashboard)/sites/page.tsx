import { readClientAccounts } from "@/lib/client/store";
import { developmentStage } from "@/lib/export/content";
import Link from "next/link";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { SiteDemoListButton } from "@/components/admin/site-demo-toggle";
import { bulkSitesAction, deleteSiteAction, duplicateSiteAction } from "@/app/admin/actions";
import { getThemeOrFallback, readSites, siteBaseUrl } from "@/lib/sites/store";
import type { Theme } from "@/lib/sites/types";

export const dynamic = "force-dynamic";

export const metadata = { title: "Sites" };

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export default async function AdminSitesPage({
  searchParams,
}: {
  searchParams: Promise<{ technology?:string; stage?:string; error?: string | string[] }>;
}) {
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const [all,accounts] = await Promise.all([readSites(),readClientAccounts()]);
  const themeList = await Promise.all(all.map((site) => getThemeOrFallback(site.themeId)));
  const themes = new Map<string, Theme>();
  for (const theme of themeList) themes.set(theme.id, theme);

  const sites=all.filter((s,i)=>(!query.technology || query.technology===(s.technology ?? "nextjs")) &&
    (!query.stage || query.stage===developmentStage(s,themeList[i],accounts.find(c=>c.siteId===s.id)?.launchStage)));
  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Client sites</p>
          <h1 className="admin-title">Sites</h1>
          <p className="admin-subtitle">
            Each site owns its own pages, business data, theme and mapped domain. Preview
            is always available; publishing removes <code>noindex</code> and enables the
            custom-domain route immediately for connected domains.
          </p>
        </div>
        <div className="admin-actions">
          <Link href="/admin/sites/new" className="admin-button admin-button--primary">
            New site
          </Link>
          <Link href="/admin/themes" className="admin-button">
            Themes
          </Link>
        </div>
      </header>

      {error === "assigned-client" && (
        <p className="admin-alert admin-alert--error" role="alert">
          This site is assigned to a client login. Reassign or delete that client account before deleting the site.
        </p>
      )}

      <section className="admin-panel">
        <div className="admin-panel__head">
          <h2>All sites</h2>
          <p>
            {sites.length} total · {sites.filter((site) => site.status === "published").length} published ·{" "}
            {sites.filter((site) => site.isDemo && site.status !== "archived").length} employee demos ·{" "}
            {sites.filter((site) => site.domains.length > 0).length} with domains
          </p>
        </div>
        <form action={bulkSitesAction}>
          <div className="admin-actions" style={{ marginBottom: "0.75rem" }}>
            <span>Bulk:</span>
            <button type="submit" name="op" value="archive" className="admin-button">Archive selected</button>
            <button type="submit" name="op" value="duplicate" className="admin-button">Duplicate selected</button>
          </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th><span className="sr-only">Select</span></th>
                <th>Site</th>
                <th>Theme</th>
                <th>Status</th>
                <th>Domain</th>
                <th>Pages</th>
                <th>Updated</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sites.map((site) => {
                const theme = themes.get(site.themeId);
                return (
                  <tr key={site.id}>
                    <td><input type="checkbox" name="ids" value={site.id} aria-label={`Select ${site.business.name}`} /></td>
                    <td>
                      <Link href={`/admin/sites/${site.id}`} className="admin-table__strong">
                        {site.business.name}
                      </Link>
                      <span className="admin-table__sub">{site.clientName}</span>
                    </td>
                    <td><Link href={"/admin/sites/"+site.id+"?tab=layout"} className="admin-text-link">{theme?.name ?? "Missing theme"} · Layout &amp; CTA</Link><small className="admin-table__sub">{site.technology ?? "nextjs"} · {theme && developmentStage(site,theme,accounts.find(c=>c.siteId===site.id)?.launchStage)}</small></td>
                    <td>
                      <span className={`admin-pill admin-pill--${site.status}`}>{site.status}</span>
                      {site.isDemo && <span className="admin-pill admin-pill--published">Employee demo</span>}
                    </td>
                    <td>
                      {site.domains[0] ? (
                        <>
                          <span className="admin-mono">{site.domains[0]}</span>
                          <span className="admin-table__sub">
                            {siteBaseUrl(site).replace("https://", "")}
                          </span>
                        </>
                      ) : (
                        <span className="admin-muted">Not mapped</span>
                      )}
                    </td>
                    <td>{site.pages.length}</td>
                    <td>{formatDate(site.updatedAt)}</td>
                    <td className="admin-table__actions">
                      <Link href={`/admin/sites/${site.id}`} className="admin-text-link">
                        Edit
                      </Link>
                      <Link href={`/sites/${site.slug}`} className="admin-text-link">
                        Preview
                      </Link>
                      <SiteDemoListButton bare siteId={site.id} isDemo={site.isDemo} status={site.status} />
                      <button type="submit" name="siteId" value={site.id} formAction={duplicateSiteAction} className="admin-text-link" style={{ background: "none", border: 0, cursor: "pointer", padding: 0, font: "inherit" }}>
                        Duplicate
                      </button>
                      <ConfirmSubmit
                        formAction={deleteSiteAction}
                        name="siteId"
                        value={site.id}
                        message={`Delete ${site.business.name}? This removes its pages, content and domain mapping. This cannot be undone.`}
                        className="admin-text-link"
                        style={{ background: "none", border: 0, cursor: "pointer", padding: 0, font: "inherit", color: "#a33a2c" }}
                      >
                        Delete
                      </ConfirmSubmit>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </form>
      </section>
    </div>
  );
}
