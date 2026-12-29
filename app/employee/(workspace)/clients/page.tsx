import Link from "next/link";
import { requireEmployee } from "@/lib/employee/auth";
import { readClientAccounts } from "@/lib/client/store";
import { readSites } from "@/lib/sites/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "My clients" };

export default async function EmployeeClientsPage() {
  const employee = await requireEmployee();
  const [accounts, sites] = await Promise.all([readClientAccounts(), readSites()]);
  const ownClients = accounts.filter((account) => account.employeeId === employee.id);
  const sitesById = new Map(sites.map((site) => [site.id, site]));

  return (
    <div className="employee-page">
      <header className="employee-page__head">
        <div>
          <p className="employee-eyebrow">Portfolio</p>
          <h1>My clients</h1>
          <p>Only clients you created are shown here.</p>
        </div>
        <Link className="employee-button employee-button--primary" href="/employee/clients/new">Create client</Link>
      </header>
      <section className="employee-panel">
        <div className="employee-panel__head">
          <div>
            <h2>Client accounts</h2>
            <p>{ownClients.length} client{ownClients.length === 1 ? "" : "s"}</p>
          </div>
        </div>
        {ownClients.length === 0 ? (
          <p className="employee-empty">You have not created any clients yet.</p>
        ) : (
          <div className="employee-table-wrap">
            <table className="employee-table">
              <thead>
                <tr>
                  <th scope="col">Client</th>
                  <th scope="col">Prepared site</th>
                  <th scope="col">Login status</th>
                  <th scope="col">Created</th>
                </tr>
              </thead>
              <tbody>
                {ownClients.map((account) => {
                  const site = sitesById.get(account.siteId);
                  return (
                    <tr key={account.id}>
                      <td data-label="Client">{account.email}</td>
                      <td data-label="Prepared site">{site?.business.name ?? "Site unavailable"} · {site?.plan} · {site?.technology ?? "nextjs"} · {account.launchStage}</td>
                      <td data-label="Login status">{account.isActive ? "Active" : account.credentialsSentAt ? "Disabled" : "Pending setup"}</td>
                      <td data-label="Created">{new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date(account.createdAt))}</td>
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
