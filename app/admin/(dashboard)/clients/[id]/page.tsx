import Link from "next/link";
import { notFound } from "next/navigation";
import { ClientAccountActions } from "@/components/admin/client-account-actions";
import { EditClientAccountForm } from "@/components/admin/client-account-form";
import { getClientAccount } from "@/lib/client/store";
import { SITE_URL } from "@/lib/site";
import { getTheme, readSites } from "@/lib/sites/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Manage client" };

export default async function AdminClientDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [account, sites] = await Promise.all([getClientAccount(id), readSites()]);
  if (!account) notFound();
  const assignedSite = sites.find((site) => site.id === account.siteId);
  const safeAccount = {
    id: account.id,
    email: account.email,
    siteId: account.siteId,
    employeeId: account.employeeId,
    isActive: account.isActive,
    credentialsSentAt: account.credentialsSentAt,
    welcomeCompletedAt: account.welcomeCompletedAt,
    launchStage: account.launchStage,
    launchSubmittedAt: account.launchSubmittedAt,
    launchStartedAt: account.launchStartedAt,
    launchCompletedAt: account.launchCompletedAt,
    launchSubmission: account.launchSubmission,
    addonRequests: account.addonRequests,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
  const loginUrl = `${SITE_URL}/client/login`;

  return (
    <div className="admin-page">
      <div className="admin-crumbs">
        <Link href="/admin/clients">Clients</Link>
        <span>/</span>
        <span>{account.email}</span>
      </div>
      <header className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Client account</p>
          <h1 className="admin-title">{account.email}</h1>
          <p className="admin-subtitle">Login URL: <code>{loginUrl}</code></p>
        </div>
      </header>
      {assignedSite && <section className="admin-panel">
        <h2>{assignedSite.clientName} · {assignedSite.business.name}</h2>
        <p>{assignedSite.plan ?? "custom"} · {assignedSite.technology ?? "nextjs"} · {(await getTheme(assignedSite.themeId))?.name} · {account.launchStage}</p>
        {account.technologyRequest && <p>Technology request · {account.technologyRequest}</p>}
        <Link href={"/admin/sites/"+assignedSite.id+"?tab=deployment"}>Deployment &amp; export</Link>
      </section>}

      <div className="admin-columns admin-client-columns">
        <EditClientAccountForm account={safeAccount} sites={sites} />
        <div className="admin-client-side">
          <ClientAccountActions
            clientId={account.id}
            isActive={account.isActive}
            credentialsSent={Boolean(account.credentialsSentAt)}
          />
          <section className="admin-panel">
            <div className="admin-panel__head"><h2>Website &amp; design</h2></div>
            {assignedSite ? (
              <>
                <p><strong>{assignedSite.business.name}</strong></p>
                <p className="admin-hint">
                  Manage this client's pages, site settings and theme from the existing site editor.
                </p>
                <Link
                  href={`/admin/sites/${assignedSite.id}?tab=theme`}
                  className="admin-button admin-button--primary"
                  style={{ marginTop: "0.9rem" }}
                >
                  Manage site &amp; design
                </Link>
              </>
            ) : (
              <p className="admin-alert admin-alert--error">
                The assigned site could not be found. Update this account to an existing site.
              </p>
            )}
          </section>
          <section className="admin-panel">
            <div className="admin-panel__head"><h2>Login details</h2></div>
            <dl className="admin-client-login-details">
              <div><dt>Username</dt><dd>{account.email}</dd></div>
              <div><dt>Login URL</dt><dd><code>{loginUrl}</code></dd></div>
              <div>
                <dt>Credentials emailed</dt>
                <dd>{account.credentialsSentAt ? new Date(account.credentialsSentAt).toLocaleString("en-GB") : "Not sent"}</dd>
              </div>
            </dl>
            <p className="admin-hint">
              Passwords are never stored in plain text or shown in Master Admin. Send / reset login details generates and emails a new password.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
