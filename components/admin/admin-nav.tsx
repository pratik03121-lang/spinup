"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const groups = [
  {
    label: "Overview",
    links: [{ href: "/admin", label: "Dashboard", exact: true }],
  },
  {
    label: "Management",
    links: [
      { href: "/admin/sites", label: "Sites" },
      { href: "/admin/brands", label: "Brands" },
      { href: "/admin/inbox", label: "Inbox" },
      { href: "/admin/support", label: "Support" },
      { href: "/admin/chat", label: "Website live chat" },
      { href: "/admin/clients", label: "Clients" },
      { href: "/admin/employees", label: "Employees" },
      { href: "/admin/audit", label: "Audit log" },
    ],
  },
  {
    label: "Design & media",
    links: [
      { href: "/admin/themes", label: "Themes" },
      { href: "/admin/media", label: "Media" },
    ],
  },
  {
    label: "Growth",
    links: [{ href: "/admin/seo-audit", label: "SEO Audit" }],
  },
  {
    label: "Account",
    links: [{ href: "/admin/settings", label: "Settings" }],
  },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav className="admin-nav" aria-label="Admin navigation">
      {groups.map((group) => (
        <div className="admin-nav__group" key={group.label}>
          <p className="admin-nav__label">{group.label}</p>
          {group.links.map((link) => {
            const active = "exact" in link && link.exact
              ? pathname === link.href
              : pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`admin-nav__link${active ? " is-active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
