import Link from "next/link";
import { notFound } from "next/navigation";
import { requireClient } from "@/lib/client/auth";
import { getSupportTicket } from "@/lib/support/store";
import { ClientTicketThread } from "@/components/support/client-ticket-thread";

export const dynamic = "force-dynamic";
export const metadata = { title: "Support ticket" };

type Props = { params: Promise<{ id: string }> };

export default async function ClientSupportTicketPage({ params }: Props) {
  const session = await requireClient();
  const { id } = await params;
  const ticket = await getSupportTicket(id);
  if (!ticket || ticket.clientAccountId !== session.id || ticket.siteId !== session.siteId) notFound();

  return (
    <div className="client-spinup-page">
      <Link href="/client/support" className="client-back-link">← Back to support</Link>
      <header className="client-spinup-heading">
        <p className="client-eyebrow">Support ticket</p>
        <h1>Ticket #{ticket.id.slice(-6).toUpperCase()}</h1>
        <p>Project: {ticket.siteName}. Replies from SPINUP appear here.</p>
      </header>
      <ClientTicketThread ticket={ticket} />
    </div>
  );
}
