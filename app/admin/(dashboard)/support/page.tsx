import Link from "next/link";
import { listSupportTickets } from "@/lib/support/store";
import { SUPPORT_STATUS_LABELS, SUPPORT_PRIORITY_LABELS } from "@/lib/support/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Support" };

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

type Props = { searchParams: Promise<{ status?: string; q?: string }> };

export default async function AdminSupportPage({ searchParams }: Props) {
  const query = await searchParams;
  const status = typeof query.status === "string" ? query.status : "all";
  const q = typeof query.q === "string" ? query.q.trim().toLowerCase() : "";
  const tickets = (await listSupportTickets()).filter((ticket) => {
    if (status !== "all" && ticket.status !== status) return false;
    if (!q) return true;
    return [ticket.subject, ticket.siteName, ticket.clientEmail, ticket.id, ticket.category].some((value) => value.toLowerCase().includes(q));
  });

  const counts = {
    all: (await listSupportTickets()).length,
    open: 0,
    in_progress: 0,
    waiting_on_client: 0,
    resolved: 0,
    closed: 0,
  } as Record<string, number>;
  for (const ticket of await listSupportTickets()) counts[ticket.status] = (counts[ticket.status] ?? 0) + 1;

  const filters = [
    ["all", "All"],
    ["open", "Open"],
    ["in_progress", "In progress"],
    ["waiting_on_client", "Waiting on client"],
    ["resolved", "Resolved"],
    ["closed", "Closed"],
  ] as const;

  return (
    <div>
      <h1>Support</h1>
      <p>Client project questions and requests. Reply publicly to the client, or add internal notes for staff.</p>

      <nav className="admin-actions" aria-label="Support filters">
        {filters.map(([value, label]) => (
          <Link
            key={value}
            className={`admin-button${status === value ? " admin-button--primary" : ""}`}
            href={value === "all" ? "/admin/support" : `/admin/support?status=${encodeURIComponent(value)}`}
          >
            {label} ({counts[value] ?? 0})
          </Link>
        ))}
      </nav>

      <form method="get" className="admin-actions" style={{ marginTop: "1rem" }}>
        {status !== "all" ? <input type="hidden" name="status" value={status} /> : null}
        <label>
          Search
          <input className="admin-input" name="q" defaultValue={q} placeholder="Subject, site, email, ticket ID" />
        </label>
        <button type="submit" className="admin-button">Filter</button>
      </form>

      <div className="admin-table-wrap" style={{ marginTop: "1rem" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Ticket</th>
              <th>Site / Client</th>
              <th>Category</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            {tickets.length === 0 ? (
              <tr><td colSpan={6}>No support tickets found.</td></tr>
            ) : tickets.map((ticket) => (
              <tr key={ticket.id}>
                <td>
                  <Link href={`/admin/support/${ticket.id}`}><strong>#{ticket.id.slice(-6).toUpperCase()}</strong> {ticket.subject}</Link>
                  <div style={{ color: "#64748b", fontSize: "0.82rem" }}>{ticket.source === "live_chat" ? "Live chat" : "Ticket form"}</div>
                </td>
                <td>
                  <div>{ticket.siteName}</div>
                  <div style={{ color: "#64748b", fontSize: "0.82rem" }}>{ticket.clientEmail}</div>
                </td>
                <td>{ticket.category}</td>
                <td>{SUPPORT_PRIORITY_LABELS[ticket.priority]}</td>
                <td>{SUPPORT_STATUS_LABELS[ticket.status]}</td>
                <td>{formatDate(ticket.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
