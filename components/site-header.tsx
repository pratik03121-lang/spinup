import Link from "next/link";
import { Brand } from "@/components/brand";
import { ArrowUpRight, Phone } from "@/components/icons";
import { MobileNav } from "@/components/mobile-nav";
import { TrackedLink } from "@/components/tracked-link";
import { publishedLocations } from "@/lib/locations";
import type { Location } from "@/lib/types";

type HeaderLink = {
  label: string;
  href: string;
};

const platformLinks: HeaderLink[] = [
  { label: "Locations", href: "/locations" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "For operators", href: "/#operators" },
];

export function SiteHeader({ location }: { location?: Location }) {
  if (location) {
    const links: HeaderLink[] = [
      { label: "The room", href: "#story" },
      { label: "Food & drink", href: "#menu" },
      { label: "Visit", href: "#visit" },
      { label: "Hours", href: "#hours" },
      { label: "Gallery", href: "#gallery" },
      { label: "FAQ", href: "#faq" },
    ];

    return (
      <header className="site-header site-header--location" id="top">
        <div className="container site-header__inner">
          <Link href="#top" className="site-header__brand">
            <Brand
              name={location.name}
              meta={`${location.address.neighbourhood}, ${location.address.city}`}
              variant="location"
            />
            <span className="sr-only"> — back to top</span>
          </Link>

          <nav className="desktop-nav" aria-label="Location navigation">
            {links.map((link) => (
              <a key={link.href} href={link.href} className="desktop-nav__link">
                {link.label}
              </a>
            ))}
          </nav>

          <div className="site-header__actions">
            <TrackedLink
              href={`tel:${location.contact.phone}`}
              className="header-call"
              event="call_click"
              eventParams={{
                location_id: location.id,
                location_name: location.name,
                placement: "header",
              }}
              aria-label={`Call ${location.name} on ${location.contact.phoneDisplay}`}
            >
              <Phone size={16} />
              <span>{location.contact.phoneDisplay}</span>
            </TrackedLink>

            <TrackedLink
              href={location.contact.reservationUrl}
              className="button button--primary button--small header-reserve"
              event="reservation_click"
              eventParams={{
                location_id: location.id,
                location_name: location.name,
                placement: "header",
              }}
            >
              {location.contact.reservationLabel}
              <ArrowUpRight size={14} />
            </TrackedLink>

            <MobileNav
              links={links}
              brandName={location.name}
              brandMeta={`${location.address.neighbourhood}, ${location.address.city}`}
              reserveHref={location.contact.reservationUrl}
              reserveLabel={location.contact.reservationLabel}
              phoneHref={`tel:${location.contact.phone}`}
              phoneLabel={location.contact.phoneDisplay}
            />
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="site-header site-header--platform">
      <div className="container site-header__inner">
        <Link href="/" className="site-header__brand">
          <Brand />
          <span className="sr-only"> — home</span>
        </Link>

        <nav className="desktop-nav" aria-label="Main navigation">
          {platformLinks.map((link) => (
            <Link key={link.href} href={link.href} className="desktop-nav__link">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="site-header__actions">
          <Link href="/locations" className="button button--primary button--small">
            Explore locations
            <ArrowUpRight size={14} />
          </Link>

          <MobileNav
            links={[
              { label: "Locations", href: "/locations" },
              ...publishedLocations.slice(0, 3).map((entry) => ({
                label: entry.name,
                href: entry.path,
              })),
              { label: "How it works", href: "/#how-it-works" },
              { label: "For operators", href: "/#operators" },
            ]}
            brandName="SPINUP"
            brandMeta="Location platform"
            reserveHref="/locations"
            reserveLabel="Find a location"
          />
        </div>
      </div>
    </header>
  );
}
