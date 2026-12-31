"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/client", label: "Overview", exact: true },
  { href: "/client/inbox", label: "Inbox" },
  { href: "/client/orders", label: "Orders" },
  { href: "/client/analytics", label: "Analytics" },
  { href: "/client/reviews", label: "Reviews" },
  { href: "/client/seo-audit", label: "SEO Audit" },
  { href: "/client/support", label: "Support" },
  { href: "/client/settings", label: "Settings" },
];

export function ClientPortalNav() {
  const pathname = usePathname();

  return (
    <nav className="client-portal-nav" aria-label="Client portal navigation">
      <p className="client-portal-nav__label">Workspace</p>
      {links.map((link) => {
        const active = link.exact
          ? pathname === link.href
          : pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`client-portal-nav__link${active ? " is-active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
