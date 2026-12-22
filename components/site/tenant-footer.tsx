import Link from "next/link";
import { defaultLabels } from "@/lib/sites/labels";
import { ArrowUpRight, Mail, MapPin, Phone } from "@/components/icons";
import { SocialIcon } from "@/components/site/social-links";
import { TrackedLink } from "@/components/tracked-link";
import { hrefForSite } from "@/components/site/tenant-header";
import type { Site } from "@/lib/sites/types";
import { IS_DEMO, SITE_NAME } from "@/lib/site";

export function SiteFooter({ site, basePath }: { site: Site; basePath: string }) {
  const business = site.business;
  const labels = { ...defaultLabels, ...site.labels };
  const year = new Date().getFullYear();
  const pageLinks = site.pages.filter((page) => page.slug !== "home" && page.showInNav);
  const reserveHref = hrefForSite(business.contact.reservationUrl, basePath);

  return (
    <footer className="t-footer">
      <div className="t-shell">
        <div className="t-footer__grid">
          <div className="t-footer__brand">
            <p className="t-footer__name">{business.name}</p>
            <p className="t-footer__tagline">{business.tagline}</p>
            {business.socials.length > 0 && (
              <div className="t-footer__socials">
                {business.socials.map((profile) => (
                  <TrackedLink
                    key={`${profile.platform}-${profile.url}`}
                    href={profile.url}
                    event="social_click"
                    eventParams={{
                      location_name: business.name,
                      platform: profile.platform,
                    }}
                    className="t-footer__link"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <SocialIcon platform={profile.platform} />
                    <span className="sr-only">{profile.platform}: </span>
                    <span>{profile.handle}</span>
                  </TrackedLink>
                ))}
              </div>
            )}
          </div>

          <div className="t-footer__col">
            <h2 className="t-footer__heading">{labels.visit}</h2>
            <address className="t-footer__address">
              <span>{business.address.street}</span>
              <span>
                {business.address.neighbourhood}, {business.address.city}, {business.address.region}{" "}
                {business.address.postalCode}
              </span>
              <span>{business.address.country}</span>
            </address>
            <TrackedLink
              href={business.contact.googleMapsUrl}
              event="directions_click"
              eventParams={{ location_name: business.name, placement: "tenant_footer" }}
              className="t-footer__link"
            >
              <MapPin size={15} />
              {labels.directions}
            </TrackedLink>
            <TrackedLink
              href={`tel:${business.contact.phone.replace(/\s+/g, "")}`}
              event="call_click"
              eventParams={{ location_name: business.name, placement: "tenant_footer" }}
              className="t-footer__link"
            >
              <Phone size={15} />
              {business.contact.phoneDisplay}
            </TrackedLink>
            <TrackedLink
              href={`mailto:${business.contact.email}`}
              event="email_click"
              eventParams={{ location_name: business.name, placement: "tenant_footer" }}
              className="t-footer__link"
            >
              <Mail size={15} />
              {business.contact.email}
            </TrackedLink>
          </div>

          <div className="t-footer__col">
            <h2 className="t-footer__heading">{labels.explore}</h2>
            {site.pages.some(page => page.slug === "home" && page.showInNav) && <Link href={hrefForSite("/", basePath)} className="t-footer__link">
              {site.pages.find(page => page.slug === "home")?.title}
            </Link>}
            {pageLinks.map((page) => (
              <Link
                key={page.id}
                href={hrefForSite(`/${page.slug}`, basePath)}
                className="t-footer__link"
              >
                {page.title}
              </Link>
            ))}
          </div>

          <div className="t-footer__col">
            <h2 className="t-footer__heading">{labels.plan}</h2>
            <TrackedLink
              href={reserveHref}
              event={business.acceptsReservations ? "reservation_click" : "contact_click"}
              eventParams={{ location_name: business.name, placement: "tenant_footer" }}
              className="t-footer__link t-footer__link--strong"
            >
              {business.contact.reservationLabel}
              <ArrowUpRight size={15} />
            </TrackedLink>
            <TrackedLink
              href={business.contact.websiteUrl}
              event="website_click"
              eventParams={{ location_name: business.name, placement: "tenant_footer" }}
              className="t-footer__link"
            >
              {labels.official}
              <ArrowUpRight size={15} />
            </TrackedLink>
            <TrackedLink
              href={business.contact.appleMapsUrl}
              event="directions_click"
              eventParams={{
                location_name: business.name,
                placement: "tenant_footer",
                provider: "apple_maps",
              }}
              className="t-footer__link"
            >
              {labels.apple}
              <ArrowUpRight size={15} />
            </TrackedLink>
          </div>
        </div>

        <div className="t-footer__bottom">
          <p>
            {site.footerText || `© ${year} ${business.legalName}. All rights reserved.`}
          </p>
          {!site.hideCredit && <p>
            <Link href="/" className="t-footer__platform">
              Site by {SITE_NAME} <ArrowUpRight size={13} />
            </Link>
          </p>}
        </div>

        {IS_DEMO && (
          <p className="t-demo-note">
            Demonstration site. Business details, photography and external links are
            illustrative sample data. Replace them with verified information before launch.
          </p>
        )}
      </div>
    </footer>
  );
}
