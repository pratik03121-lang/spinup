import { readEmployeeAccounts } from "@/lib/employee/store";
import { databaseSetup, needsClientDatabase } from "@/lib/client/postgres";
import Link from "next/link";
import { CreateClientAccountForm } from "@/components/admin/client-account-form";
import { readSites, readThemes } from "@/lib/sites/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Add client" };

export default async function NewClientPage({
  searchParams,
}: {
  searchParams: Promise<{ site?: string | string[] }>;
}) {
  const [sites, themes, query] = await Promise.all([readSites(), readThemes(), searchParams]);
  const requestedSiteId = Array.isArray(query.site) ? query.site[0] : query.site;
  const initialSiteId = sites.some((site) => site.id === requestedSiteId) ? requestedSiteId : undefined;
  return (
    <div className="admin-page">
      <div className="admin-crumbs">
        <Link href="/admin/clients">Clients</Link>
        <span>/</span>
        <span>New</span>
      </div>
      <header className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Client access</p>
          <h1 className="admin-title">Add a client</h1>
          <p className="admin-subtitle">
            Assign a website, choose the client package (1.0 / 2.0 / 3.0) and finalize its theme.
          </p>
        </div>
      </header>
      {needsClientDatabase ? (
        <p className="admin-alert admin-alert--error" role="alert">{databaseSetup}</p>
      ) : sites.length === 0 ? (
        <section className="admin-panel">
          <h2>No sites are available</h2>
          <p className="admin-hint">Create a site before adding a client login.</p>
          <Link href="/admin/sites/new" className="admin-button admin-button--primary" style={{ marginTop: "1rem" }}>
            Create site
          </Link>
        </section>
      ) : (
        <CreateClientAccountForm employees={(await readEmployeeAccounts()).filter(e => e.isActive).map(e => ({id:e.id,name:e.firstName+" "+e.lastName}))} sites={sites} themes={themes} initialSiteId={initialSiteId} />
      )}
    </div>
  );
}
