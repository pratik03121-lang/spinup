import Link from "next/link";
import { requireClient } from "@/lib/client/auth";
import { getSite, readInbox } from "@/lib/sites/store";
import { LeadInbox } from "@/components/admin/lead-inbox";
import type { Lead } from "@/lib/sites/forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inbox" };

export default async function ClientInboxPage() {
  const session = await requireClient();
  const site = await getSite(session.siteId);
  // Clients see their own site's inquiries and status only — internal notes,
  // assignment and submission metadata never leave the server.
  const leads: Lead[] = (await readInbox(session.siteId)).map((lead) => ({
    id: lead.id, kind: lead.kind, email: lead.email, created: lead.created, createdAt: lead.createdAt,
    page: lead.page, name: lead.name, phone: lead.phone, message: lead.message, consent: lead.consent,
    siteId: lead.siteId, status: lead.status, sourcePage: lead.sourcePage, sourcePath: lead.sourcePath,
    service: lead.service, preferredDate: lead.preferredDate, preferredTime: lead.preferredTime,
  }));
  return (
    <div className="client-spinup-page">
      <Link href="/client" className="client-back-link">← Back to client dashboard</Link>
      <header className="client-spinup-heading">
        <h1>Inbox</h1>
        <p>Messages and newsletter signups from {site?.business.name ?? "your website"}. Mark an entry read once you have replied.</p>
      </header>
      <LeadInbox siteId={session.siteId} leads={leads} mode="client" timezone={site?.business.hours.timezone} />
    </div>
  );
}
