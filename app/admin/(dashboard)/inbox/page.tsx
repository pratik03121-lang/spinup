import Link from "next/link";
import { LeadInbox } from "@/components/admin/lead-inbox";
import { readEmployeeAccounts } from "@/lib/employee/store";
import { readInbox, readSites } from "@/lib/sites/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inbox" };

export default async function AdminInboxPage({
  searchParams,
}: {
  searchParams: Promise<{ siteId?: string | string[] }>;
}) {
  const query = await searchParams;
  const requested = Array.isArray(query.siteId) ? query.siteId[0] : query.siteId;
  const sites = await readSites();
  const site = sites.find((entry) => entry.id === requested) ?? sites[0];
  const employees = (await readEmployeeAccounts())
    .filter((e) => e.isActive)
    .map((e) => ({ id: e.id, label: `${e.firstName} ${e.lastName} (${e.email})` }));

  return (
    <div>
      <h1>Inbox &amp; inquiries</h1>
      <p>Form leads and inquiries across client sites. Filter by site, then work status, assignment and notes per entry.</p>
      <nav className="admin-actions" aria-label="Choose a site">
        {sites.map((entry) => (
          <Link
            key={entry.id}
            className={`admin-button${site?.id === entry.id ? " admin-button--primary" : ""}`}
            href={`/admin/inbox?siteId=${encodeURIComponent(entry.id)}`}
          >
            {entry.business.name}
          </Link>
        ))}
      </nav>
      {site ? (
        <LeadInbox
          siteId={site.id}
          leads={await readInbox(site.id)}
          mode="admin"
          timezone={site.business.hours.timezone}
          employees={employees}
        />
      ) : (
        <p>No sites yet.</p>
      )}
    </div>
  );
}
