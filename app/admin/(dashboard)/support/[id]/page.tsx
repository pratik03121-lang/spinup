import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminSupportTicket } from "@/components/support/admin-support-ticket";
import { readEmployeeAccounts } from "@/lib/employee/store";
import { getSupportTicket } from "@/lib/support/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Support ticket" };

type Props = { params: Promise<{ id: string }> };

export default async function AdminSupportTicketPage({ params }: Props) {
  const { id } = await params;
  const ticket = await getSupportTicket(id);
  if (!ticket) notFound();
  const employees = (await readEmployeeAccounts())
    .filter((employee) => employee.isActive)
    .map((employee) => ({ id: employee.id, label: `${employee.firstName} ${employee.lastName} (${employee.email})` }));

  return (
    <div>
      <p><Link href="/admin/support">← Back to support</Link></p>
      <h1>Support ticket #{ticket.id.slice(-6).toUpperCase()}</h1>
      <p><strong>{ticket.subject}</strong></p>
      <p>
        Site: {ticket.siteName} · Client: {ticket.clientEmail} · Source: {ticket.source === "live_chat" ? "Live chat" : "Ticket form"}
      </p>
      <AdminSupportTicket ticket={ticket} employees={employees} />
    </div>
  );
}
