import { ConfirmSubmit } from "./confirm-submit";
import { deleteProductAction, saveProductAction, setOrderStatusAction } from "@/app/admin/commerce-actions";
import { paypalConfigured, stripeConfigured } from "@/lib/commerce/payments";
import { listOrders } from "@/lib/commerce/store";
import { planFor } from "@/lib/sites/plans";
import type { Product, Site } from "@/lib/sites/types";

function money(cents: number, currency: string): string {
  try { return new Intl.NumberFormat("en", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100); }
  catch { return `${currency.toUpperCase()} ${(cents / 100).toFixed(2)}`; }
}

/** Pro commerce: product catalog + orders. Gateway secrets live in env only. */
export async function CommercePanel({ site, error }: { site: Site; error?: string }) {
  const plan = planFor(site);
  const orders = await listOrders(site.id);
  const products = site.store?.products ?? [];
  const gateways = [stripeConfigured() ? "Stripe" : null, paypalConfigured() ? "PayPal" : null].filter(Boolean);
  return (
    <section className="admin-panel">
      <div className="admin-panel__head">
        <div>
          <h2>Commerce</h2>
          <p>
            {plan.onlineStore
              ? gateways.length
                ? `Hosted checkout via ${gateways.join(" + ")}. Prices are re-calculated server-side at checkout; webhook delivery marks orders paid.`
                : "No payment gateway is configured. Set STRIPE_SECRET_KEY (test key first) or PAYPAL_CLIENT_ID + PAYPAL_CLIENT_SECRET in the environment, then add the matching webhook endpoint."
              : `${plan.name} does not include an online store. Products can be prepared here only after upgrading to Pro.`}
          </p>
        </div>
      </div>
      {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
      <p><small>Webhook endpoints: <code>POST /api/webhooks/stripe</code> · <code>POST /api/webhooks/paypal</code> (register both in your gateway dashboard when live).</small></p>

      <h3>Products</h3>
      {!products.length && <p>No products yet.</p>}
      <ul className="admin-page-list">
        {products.map((product) => (
          <li key={product.id} className="admin-page-row">
            <div>
              <strong>{product.name}</strong> · {money(product.priceCents, site.store?.currency ?? "USD")}{product.active === false ? " · inactive" : ""}
              {product.description && <p>{product.description}</p>}
              <details>
                <summary className="admin-text-link" style={{ cursor: "pointer" }}>Edit</summary>
                <ProductForm siteId={site.id} product={product} />
              </details>
              <form action={deleteProductAction} style={{ display: "inline" }}>
                <input type="hidden" name="siteId" value={site.id} />
                <input type="hidden" name="productId" value={product.id} />
                <ConfirmSubmit className="admin-text-link" message={`Delete product ${product.name}?`}>Delete</ConfirmSubmit>
              </form>
            </div>
          </li>
        ))}
      </ul>
      <h3>Add product</h3>
      <ProductForm siteId={site.id} />

      <h3>Orders</h3>
      {!orders.length ? <p>No orders yet.</p> : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Date (UTC)</th><th>Items</th><th>Total</th><th>Gateway</th><th>Status</th><th>Mark</th></tr></thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>{order.createdAt.replace("T", " ").slice(0, 16)}</td>
                  <td>{order.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</td>
                  <td>{money(order.totalCents, order.currency)}</td>
                  <td>{order.gateway}</td>
                  <td><span className={`admin-pill ${order.status === "paid" || order.status === "fulfilled" ? "admin-pill--published" : "admin-pill--draft"}`}>{order.status}</span></td>
                  <td>
                    <form action={setOrderStatusAction} className="admin-row-actions">
                      <input type="hidden" name="siteId" value={site.id} />
                      <input type="hidden" name="orderId" value={order.id} />
                      <select className="admin-input" name="status" defaultValue="fulfilled" aria-label={`New status for order ${order.id}`}>
                        <option value="fulfilled">Fulfilled</option>
                        <option value="refunded">Refunded</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      <button type="submit" className="admin-button admin-button--small">Save</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ProductForm({ siteId, product }: { siteId: string; product?: Product }) {
  return (
    <form action={saveProductAction} className="admin-form" style={{ marginTop: "0.6rem" }}>
      <input type="hidden" name="siteId" value={siteId} />
      {product && <input type="hidden" name="productId" value={product.id} />}
      <div className="admin-form__grid">
        <label className="admin-field"><span className="admin-label">Name</span>
          <input className="admin-input" name="name" required maxLength={160} defaultValue={product?.name ?? ""} /></label>
        <label className="admin-field"><span className="admin-label">Price (major units, e.g. 24.00)</span>
          <input className="admin-input" name="price" type="number" step="0.01" min={0} required defaultValue={product ? (product.priceCents / 100).toFixed(2) : ""} /></label>
        <label className="admin-field"><span className="admin-label">Description</span>
          <input className="admin-input" name="description" maxLength={500} defaultValue={product?.description ?? ""} /></label>
        <label className="admin-field"><span className="admin-label">Image path (optional)</span>
          <input className="admin-input" name="image" maxLength={300} placeholder="/images/product.webp" defaultValue={product?.image ?? ""} /></label>
      </div>
      <label className="admin-check">
        <input type="checkbox" name="active" defaultChecked={product?.active !== false} /> Active (available at checkout)
      </label>
      <button type="submit" className="admin-button admin-button--small admin-button--primary">Save product</button>
    </form>
  );
}
