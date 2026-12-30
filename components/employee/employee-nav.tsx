"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/employee", label: "Overview", exact: true },
  { href: "/employee/demos", label: "Demo sites" },
  { href: "/employee/clients", label: "My clients" },
  { href: "/employee/inbox", label: "Inbox" },
  { href: "/employee/seo-audit", label: "SEO audit" },
  { href: "/employee/settings", label: "Settings" },
];

export function EmployeeNav() {
  const pathname = usePathname();
  return (
    <nav className="employee-nav" aria-label="Employee navigation">
      <p className="employee-nav__label">Sales workspace</p>
      {links.map((link) => {
        const active = "exact" in link && link.exact
          ? pathname === link.href
          : pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`employee-nav__link${active ? " is-active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
