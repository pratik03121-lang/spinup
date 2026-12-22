import Link from "next/link";
import { ArrowUpRight, Phone } from "@/components/icons";
import { MobileNav } from "@/components/mobile-nav";
import { TrackedLink } from "@/components/tracked-link";
import type { Site } from "@/lib/sites/types";

export function hrefForSite(path: string, basePath: string): string {
  if (!path) return basePath || "/";
  if (/^(?:https?:|mailto:|tel:|#)/.test(path)) return path;
  return `${basePath}${path.startsWith("/") ? path : `/${path}`}`;
}

export function SiteHeader({ site, basePath }: { site: Site; basePath: string }) {
  const business = site.business;
  const pageLinks = site.pages
    .filter((page) => page.showInNav)
    .map((page) => ({
      label: page.title,
      href: page.slug === "home" ? hrefForSite("/", basePath) : hrefForSite(`/${page.slug}`, basePath),
    }));

  const reserveHref = hrefForSite(business.contact.reservationUrl, basePath);
  const phoneHref = `tel:${business.contact.phone.replace(/\s+/g, "")}`;

  return (
    <header className="t-header">
      <div className="t-shell t-header__inner">
        <Link href={hrefForSite("/", basePath)} className="t-brand">
          {site.logo ? <img src={site.logo} alt={business.name} style={{ maxWidth: "min(35vw, 180px)", maxHeight: "var(--custom-logoHeight, 48px)" }} /> :
            <span className="t-brand__name">{business.name}</span>}
          <span className="t-brand__meta">
            {business.address.neighbourhood}, {business.address.city}
          </span>
        </Link>

        <nav className="t-nav" aria-label="Main navigation">
          {pageLinks.map((link) => (
            <Link key={link.href} href={link.href} className="t-nav__link">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="t-header__actions">
          <TrackedLink
            href={phoneHref}
            className="t-header__phone"
            event="call_click"
            eventParams={{ location_name: business.name, placement: "tenant_header" }}
          >
            <Phone size={15} />
            <span className="sr-only">Call </span>
            <span>{business.contact.phoneDisplay}</span>
          </TrackedLink>

          <TrackedLink
            href={reserveHref}
            className="t-button t-button--primary t-button--small t-header__reserve"
            event={business.acceptsReservations ? "reservation_click" : "contact_click"}
            eventParams={{ location_name: business.name, placement: "tenant_header" }}
          >
            {business.contact.reservationLabel}
            <ArrowUpRight size={14} />
          </TrackedLink>

          <MobileNav
            links={pageLinks}
            brandName={business.name}
            brandMeta={`${business.address.neighbourhood}, ${business.address.city}`}
            reserveHref={reserveHref}
            reserveLabel={business.contact.reservationLabel}
            phoneHref={phoneHref}
            phoneLabel={business.contact.phoneDisplay}
          />
        </div>
      </div>
    </header>
  );
}
