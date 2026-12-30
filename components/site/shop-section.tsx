"use client";

import { useState } from "react";
import { createCheckoutAction } from "@/app/sites/shop-actions";
import { trackEvent } from "@/lib/analytics";
import type { Product } from "@/lib/sites/types";

function formatPrice(cents: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);
  } catch {
    return `${currency.toUpperCase()} ${(cents / 100).toFixed(2)}`;
  }
}

/** Tenant shop: quantities are chosen here, prices are always re-resolved server-side at checkout. */
export function ShopSection({
  slug, page, eyebrow, title, body, products, currency, checkoutNote,
}: {
  slug: string;
  page: string;
  eyebrow?: string;
  title?: string;
  body?: string[];
  products: Product[];
  currency: string;
  checkoutNote?: string;
}) {
  const [cart, setCart] = useState<Record<string, number>>({});
  const available = products.filter((p) => p.active !== false);
  const entries = Object.entries(cart).filter(([, qty]) => qty > 0);
  const total = entries.reduce((sum, [id, qty]) => {
    const product = available.find((p) => p.id === id);
    return sum + (product ? product.priceCents * qty : 0);
  }, 0);
  const setQty = (id: string, qty: number) => setCart((c) => ({ ...c, [id]: Math.max(0, Math.min(99, qty)) }));

  return (
    <section className="t-shell t-shop" aria-label={title ?? "Shop"}>
      {eyebrow && <p className="t-eyebrow">{eyebrow}</p>}
      <h2 className="t-display">{title || "Shop"}</h2>
      {body?.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
      {!available.length ? <p>Our online shop is coming soon.</p> : (
        <form action={createCheckoutAction}>
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="page" value={page} />
          <input type="hidden" name="cart" value={JSON.stringify(entries.map(([productId, qty]) => ({ productId, qty })))} />
          <ul className="t-shop__items">
            {available.map((product) => (
              <li key={product.id} className="t-shop__item">
                {product.image && <img src={product.image} alt="" loading="lazy" width={320} height={240} />}
                <div>
                  <strong>{product.name}</strong>
                  {product.description && <p>{product.description}</p>}
                </div>
                <span>{formatPrice(product.priceCents, currency)}</span>
                <span className="t-shop__qty">
                  <button type="button" aria-label={`Remove one ${product.name}`} onClick={() => setQty(product.id, (cart[product.id] ?? 0) - 1)}>−</button>
                  <input aria-label={`Quantity for ${product.name}`} type="number" min={0} max={99} value={cart[product.id] ?? 0}
                    onChange={(e) => setQty(product.id, Number(e.target.value) || 0)} />
                  <button type="button" aria-label={`Add one ${product.name}`} onClick={() => setQty(product.id, (cart[product.id] ?? 0) + 1)}>+</button>
                </span>
              </li>
            ))}
          </ul>
          <label>
            Email for your receipt (optional){" "}
            <input name="customerEmail" type="email" maxLength={254} autoComplete="email" />
          </label>
          <button
            type="submit"
            className="t-button t-button--primary"
            disabled={!entries.length}
            onClick={() => trackEvent("catalog_click", { location_id: slug, page_slug: page })}
          >
            Checkout · {formatPrice(total, currency)}
          </button>
          {checkoutNote && <p><small>{checkoutNote}</small></p>}
          <p><small>Secure hosted checkout. Prices are confirmed server-side before payment.</small></p>
        </form>
      )}
    </section>
  );
}
