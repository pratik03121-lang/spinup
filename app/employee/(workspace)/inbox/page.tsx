import { requireEmployee } from "@/lib/employee/auth";
import { readClientAccounts } from "@/lib/client/store";
import { readInbox, readSites } from "@/lib/sites/store";
import { LeadInbox } from "@/components/admin/lead-inbox";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inbox" };

export default async function EmployeeInboxPage() {
  const session = await requireEmployee();
  const mySiteIds = new Set(
    (await readClientAccounts()).filter((a) => a.employeeId === session.id).map((a) => a.siteId),
  );
  const sites = (await readSites()).filter((s) => mySiteIds.has(s.id));

  return (
    <div>
      <h1>Inbox &amp; inquiries</h1>
      <p>Leads for websites assigned to your clients. Update status, assign entries to yourself, and add internal notes.</p>
      {!sites.length && <p>No client websites are assigned to you yet.</p>}
      {await Promise.all(sites.map(async (site) => (
        <section key={site.id}>
          <h2>{site.business.name}</h2>
          <LeadInbox
            siteId={site.id}
            leads={await readInbox(site.id)}
            mode="employee"
            timezone={site.business.hours.timezone}
            currentEmployee={{ id: session.id, label: session.email }}
          />
        </section>
      )))}
    </div>
  );
}
