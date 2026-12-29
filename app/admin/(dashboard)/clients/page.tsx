import { developmentStage } from "@/lib/export/content";
import Link from "next/link";
import { readClientAccounts } from "@/lib/client/store";
import { readEmployeeAccounts } from "@/lib/employee/store";
import { readSites, readThemes } from "@/lib/sites/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Clients" };

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export default async function AdminClientsPage({searchParams}: {searchParams:Promise<Record<string,string>>}) {
  const q = await searchParams;
  const [accounts, sites, themes, employees] = await Promise.all([
    readClientAccounts(),
    readSites(),
    readThemes(),
    readEmployeeAccounts(),
  ]);
  const sitesById = new Map(sites.map((site) => [site.id, site]));
  const themesById = new Map(themes.map((theme) => [theme.id, theme]));
  const employeesById = new Map(employees.map((employee) => [employee.id, employee.email]));

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Client access</p>
          <h1 className="admin-title">Clients</h1>
          <p className="admin-subtitle">
            Manage client logins and assign each account one site. Clients can access its design preview and launch workspace.
          </p>
        </div>
        <div className="admin-actions">
          <Link href="/admin/clients/new" className="admin-button admin-button--primary">
            Add client
          </Link>
        </div>
      </header>

      <form className="admin-actions">
        {Object.entries({plan:["starter","growth","pro","custom"],technology:["nextjs","wordpress-acf"],employee:employees.map(e=>e.email),status:["active","inactive","setup","submitted","in_progress","live"]}).map(([key,values]) =>
          <label key={key}>{key} <select name={key} defaultValue={q[key]} className="admin-input"><option value="">All</option>{values.map(v=><option key={v}>{v}</option>)}</select></label>)}
        <button className="admin-button">Filter clients</button>
      </form>
      <section className="admin-panel">
        <div className="admin-panel__head">
          <h2>Client accounts</h2>
          <p>{accounts.length} total · {accounts.filter((account) => account.isActive).length} active</p>
        </div>
        {accounts.length === 0 ? (
          <p className="admin-empty">No client logins yet. Add a client and assign an existing site.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Client / username</th>
                  <th scope="col">Assigned site</th>
                  <th scope="col">Owner</th>
                  <th scope="col">Design</th>
                  <th scope="col">Access</th>
                  <th scope="col">Created</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((account) => {
                  const site = sitesById.get(account.siteId);
                  if (q.plan && q.plan !== (site?.plan ?? "custom") || q.technology && q.technology !== (site?.technology ?? "nextjs") ||
                    q.employee && q.employee !== employeesById.get(account.employeeId ?? "") ||
                    q.status && q.status !== (account.isActive ? "active" : "inactive") && q.status !== account.launchStage) return null;
                  const theme = site ? themesById.get(site.themeId) : undefined;
                  const status = account.isActive
                    ? { label: "Active", className: "published" }
                    : account.credentialsSentAt
                      ? { label: "Deactivated", className: "archived" }
                      : { label: "Pending email", className: "draft" };
                  return (
                    <tr key={account.id}>
                      <td data-label="Client / username">
                        <Link href={`/admin/clients/${account.id}`} className="admin-table__strong">
                          {account.email}
                        </Link>
                        <span className="admin-table__sub">Username</span>
                      </td>
                      <td data-label="Assigned site">
                        {site ? site.business.name : <span className="admin-muted">Site unavailable</span>}
                        {site && <span className="admin-table__sub">{site.clientName}</span>}
                      </td>
                      <td data-label="Owner">
                        {account.employeeId
                          ? employeesById.get(account.employeeId) ?? "Employee unavailable"
                          : "Master Admin"}
                      </td>
                      <td data-label="Design">{theme?.name ?? "Theme unavailable"}<small className="admin-table__sub">{site?.plan ?? "custom"} · {site?.technology ?? "nextjs"} · {account.launchStage} · {site && theme && developmentStage(site,theme,account.launchStage)}</small>{account.technologyRequest && <p>Migration request · {account.technologyRequest}</p>}</td>
                      <td data-label="Access">
                        <span className={`admin-pill admin-pill--${status.className}`}>{status.label}</span>
                      </td>
                      <td data-label="Created">{formatDate(account.createdAt)}</td>
                      <td className="admin-table__actions" data-label="Actions">
                        <Link href={`/admin/clients/${account.id}`} className="admin-text-link">Manage</Link>
                        {site && (
                          <Link href={`/admin/sites/${site.id}?tab=theme`} className="admin-text-link">
                            Site &amp; design
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
