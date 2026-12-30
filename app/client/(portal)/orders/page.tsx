import Link from "next/link";
import { requireClient } from "@/lib/client/auth";
import { listOrders } from "@/lib/commerce/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Orders" };

function money(cents: number, currency: string): string {
  try { return new Intl.NumberFormat("en", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100); }
  catch { return `${currency.toUpperCase()} ${(cents / 100).toFixed(2)}`; }
}

/** Read-only order history for the client's own site. */
export default async function ClientOrdersPage() {
  const session = await requireClient();
  const orders = await listOrders(session.siteId);
  return (
    <div className="client-spinup-page">
      <Link href="/client" className="client-back-link">← Back to client dashboard</Link>
      <header className="client-spinup-heading">
        <h1>Orders</h1>
        <p>Online store orders for your website. Payment and fulfilment are managed by the SPINUP team.</p>
      </header>
      {!orders.length ? <p>No orders yet.</p> : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Date (UTC)</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>{order.createdAt.replace("T", " ").slice(0, 16)}</td>
                  <td>{order.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</td>
                  <td>{money(order.totalCents, order.currency)}</td>
                  <td>{order.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
