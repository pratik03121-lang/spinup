import Link from "next/link";
import { requireClient } from "@/lib/client/auth";
import { getSite } from "@/lib/sites/store";
import { listSupportTicketsForClient } from "@/lib/support/store";
import { SUPPORT_STATUS_LABELS, SUPPORT_PRIORITY_LABELS } from "@/lib/support/types";
import { ClientSupportForm } from "@/components/support/client-support-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Support" };

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", { dateStyle: "medium" });
}

export default async function ClientSupportPage() {
  const session = await requireClient();
  const [site, tickets] = await Promise.all([
    getSite(session.siteId),
    listSupportTicketsForClient(session.id),
  ]);

  return (
    <div className="client-spinup-page">
      <Link href="/client" className="client-back-link">← Back to client dashboard</Link>
      <header className="client-spinup-heading">
        <p className="client-eyebrow">Project support</p>
        <h1>Support</h1>
        <p>Raise a project question for {site?.business.name ?? "your site"}. We usually reply within 1 business day. For urgent launch issues, mark priority as Urgent.</p>
      </header>

      <ClientSupportForm siteName={site?.business.name ?? "Your site"} />

      <section className="client-account-settings-panel" style={{ marginTop: "1rem", maxWidth: "none" }}>
        <div className="client-account-settings-panel__head">
          <div>
            <h2>My tickets</h2>
            <p>Track your requests and replies in one place.</p>
          </div>
        </div>

        {tickets.length === 0 ? (
          <p className="client-workspace-hint">No support tickets yet.</p>
        ) : (
          <div style={{ display: "grid", gap: "0.75rem" }}>
            {tickets.map((ticket) => (
              <Link
                key={ticket.id}
                href={`/client/support/${ticket.id}`}
                style={{ display: "block", padding: "1rem", border: "1px solid #dbeafe", borderRadius: 14, textDecoration: "none", background: "#fff" }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap", alignItems: "flex-start" }}>
                  <div>
                    <strong style={{ display: "block", color: "#164e63", marginBottom: "0.2rem" }}>#{ticket.id.slice(-6).toUpperCase()} · {ticket.subject}</strong>
                    <span style={{ color: "#64748b", fontSize: "0.78rem" }}>{ticket.category} · {SUPPORT_PRIORITY_LABELS[ticket.priority]} priority · Updated {formatDate(ticket.updatedAt)}</span>
                  </div>
                  <span className={`client-launch-stage client-launch-stage--${ticket.status === "resolved" || ticket.status === "closed" ? "live" : ticket.status === "waiting_on_client" ? "submitted" : ticket.status === "in_progress" ? "in_progress" : "setup"}`}>
                    {SUPPORT_STATUS_LABELS[ticket.status]}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
