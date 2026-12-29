import Link from "next/link";
import { CreateEmployeeClientForm } from "@/components/employee/create-client-form";
import { clientSessionConfigured } from "@/lib/client/auth";
import { databaseSetup, needsClientDatabase } from "@/lib/client/postgres";
import { readClientAccounts } from "@/lib/client/store";
import { readSites, readThemes } from "@/lib/sites/store";
import { themeTierOf } from "@/lib/sites/plans";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create client" };

export default async function NewEmployeeClientPage({searchParams}:{searchParams:Promise<{site?:string}>}) {
  const {site: requested} = await searchParams;
  const [sites, themes, clients] = await Promise.all([readSites(), readThemes(), readClientAccounts()]);
  const assignedSiteIds = new Set(clients.map((client) => client.siteId));
  const availableSites = sites
    .filter((site) => !site.isDemo && site.status !== "archived" && !assignedSiteIds.has(site.id))
    .map((site) => ({
      id: site.id,
      businessName: site.clientName+" · "+site.business.name,
      status: site.status,
      plan: site.plan ?? "starter",
      themeId: site.themeId,
    }));
  const themeOptions = themes.map((theme) => ({
    id: theme.id,
    name: theme.name,
    technology: theme.technology, active: theme.active, industry: theme.industry, thumbnail: theme.thumbnail,
    tier: themeTierOf(theme),
  }));

  return (
    <div className="employee-page">
      <div className="employee-crumbs">
        <Link href="/employee/clients">My clients</Link>
        <span>/</span>
        <span>New</span>
      </div>
      <header className="employee-page__head">
        <div>
          <p className="employee-eyebrow">Client access</p>
          <h1>Create a client</h1>
          <p>Assign a prepared site, pick the package (1.0 / 2.0 / 3.0), and finalize the theme for this client.</p>
        </div>
      </header>
      {needsClientDatabase ? (
        <p className="employee-status is-error" role="alert">{databaseSetup}</p>
      ) : !clientSessionConfigured() ? (
        <p className="employee-status is-error" role="alert">
          Client sign-in is unavailable. Contact the Master Admin to configure CLIENT_SESSION_SECRET.
        </p>
      ) : availableSites.length === 0 ? (
        <section className="employee-panel">
          <h2>No prepared sites available</h2>
          <p className="employee-empty">
            Ask the Master Admin to prepare an unassigned, non-demo site before creating a client login.
          </p>
        </section>
      ) : (
        <section className="employee-panel employee-panel--narrow">
          <div className="employee-panel__head">
            <div>
              <h2>Client login details</h2>
              <p>The package and theme you choose will be finalized and locked for this client.</p>
            </div>
          </div>
          <CreateEmployeeClientForm sites={availableSites.filter(s=>!requested || s.id===requested)} themes={themeOptions} />
        </section>
      )}
    </div>
  );
}
