import Link from "next/link";
import { readClientAccounts } from "@/lib/client/store";
import { requireEmployee } from "@/lib/employee/auth";
import { readSites } from "@/lib/sites/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Overview" };

export default async function EmployeeDashboardPage() {
  const employee = await requireEmployee();
  const [clients, sites] = await Promise.all([readClientAccounts(), readSites()]);
  const ownClients = clients.filter((client) => client.employeeId === employee.id);
  const demoCount = sites.filter((site) => site.isDemo && site.status !== "archived").length;
  const activeClients = ownClients.filter((client) => client.isActive).length;

  return (
    <div className="employee-page">
      <header className="employee-page__head">
        <div>
          <p className="employee-eyebrow">Sales workspace</p>
          <h1>Welcome back</h1>
          <p>Present approved demos, run prospect audits, and manage clients you create.</p>
        </div>
      </header>

      <section className="employee-stats" aria-label="Employee workspace summary">
        <div className="employee-stat">
          <span>Demo sites</span>
          <strong>{demoCount}</strong>
          <Link href="/employee/demos">Browse curated demos</Link>
        </div>
        <div className="employee-stat">
          <span>My clients</span>
          <strong>{ownClients.length}</strong>
          <small>{activeClients} active logins</small>
        </div>
        <div className="employee-stat">
          <span>Prospect audits</span>
          <strong>SEO</strong>
          <Link href="/employee/seo-audit">Run a public website audit</Link>
        </div>
      </section>

      <section className="employee-panel">
        <div className="employee-panel__head">
          <div>
            <h2>Sales tools</h2>
            <p>Your workspace is limited to curated demos and your own clients.</p>
          </div>
        </div>
        <div className="employee-tool-grid">
          <Link href="/employee/demos" className="employee-tool-card">
            <strong>Demo catalog</strong>
            <span>Open read-only demo websites approved by the Master Admin.</span>
          </Link>
          <Link href="/employee/clients/new" className="employee-tool-card">
            <strong>Create a client</strong>
            <span>Set up a client login using a site prepared by the Master Admin.</span>
          </Link>
          <Link href="/employee/seo-audit" className="employee-tool-card">
            <strong>SEO audit</strong>
            <span>Scan a prospect’s public website and download the report.</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
