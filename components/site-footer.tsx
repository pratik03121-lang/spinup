import Link from "next/link";
import { Brand } from "@/components/brand";
import {
  ArrowUpRight,
  Facebook,
  Instagram,
  Mail,
  MapPin,
  Phone,
} from "@/components/icons";
import { TrackedLink } from "@/components/tracked-link";
import { formatAddressLines, publishedLocations } from "@/lib/locations";
import { IS_DEMO, PLATFORM_EMAIL, SITE_NAME } from "@/lib/site";
import type { Location } from "@/lib/types";

function SocialIcon({ platform }: { platform: string }) {
  if (platform.toLowerCase() === "instagram") return <Instagram size={16} />;
  if (platform.toLowerCase() === "facebook") return <Facebook size={16} />;
  return <ArrowUpRight size={16} />;
}

export function SiteFooter({ location }: { location?: Location }) {
  const year = new Date().getFullYear();

  if (location) {
    const socials = location.socialProfiles;

    return (
      <footer className="site-footer site-footer--location">
        <div className="container">
          <div className="site-footer__top">
            <div className="site-footer__brand">
              <Brand
                name={location.name}
                meta={location.category}
                variant="location"
              />
              <p className="site-footer__tagline">{location.tagline}</p>
              <div className="site-footer__socials">
                {socials.map((profile) => (
                  <TrackedLink
                    key={profile.platform}
                    href={profile.url}
                    event="social_click"
                    eventParams={{
                      location_id: location.id,
                      location_name: location.name,
                      platform: profile.platform,
                    }}
                    className="social-link"
                    aria-label={`${location.name} on ${profile.platform} — ${profile.handle}`}
                  >
                    <SocialIcon platform={profile.platform} />
                    <span>{profile.handle}</span>
                  </TrackedLink>
                ))}
              </div>
            </div>

            <div className="site-footer__col">
              <h2 className="footer-heading">Visit</h2>
              <address className="footer-address">
                {formatAddressLines(location).map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </address>
              <TrackedLink
                href={location.contact.googleMapsUrl}
                event="directions_click"
                eventParams={{
                  location_id: location.id,
                  location_name: location.name,
                  placement: "footer",
                }}
                className="footer-link"
              >
                <MapPin size={15} />
                Get directions
              </TrackedLink>
              <TrackedLink
                href={`tel:${location.contact.phone}`}
                event="call_click"
                eventParams={{
                  location_id: location.id,
                  location_name: location.name,
                  placement: "footer",
                }}
                className="footer-link"
              >
                <Phone size={15} />
                {location.contact.phoneDisplay}
              </TrackedLink>
              <TrackedLink
                href={`mailto:${location.contact.email}`}
                event="email_click"
                eventParams={{
                  location_id: location.id,
                  location_name: location.name,
                  placement: "footer",
                }}
                className="footer-link"
              >
                <Mail size={15} />
                {location.contact.email}
              </TrackedLink>
            </div>

            <div className="site-footer__col">
              <h2 className="footer-heading">Explore</h2>
              <a href="#story" className="footer-link">The room</a>
              <a href="#menu" className="footer-link">Food &amp; drink</a>
              <a href="#visit" className="footer-link">Find us</a>
              <a href="#hours" className="footer-link">Opening hours</a>
              <a href="#gallery" className="footer-link">Gallery</a>
              <a href="#faq" className="footer-link">FAQ</a>
            </div>

            <div className="site-footer__col">
              <h2 className="footer-heading">Plan a visit</h2>
              <TrackedLink
                href={location.contact.reservationUrl}
                event="reservation_click"
                eventParams={{
                  location_id: location.id,
                  location_name: location.name,
                  placement: "footer",
                }}
                className="footer-link footer-link--strong"
              >
                Reserve a table
                <ArrowUpRight size={15} />
              </TrackedLink>
              <TrackedLink
                href={location.contact.menuUrl}
                event="menu_click"
                eventParams={{
                  location_id: location.id,
                  location_name: location.name,
                  placement: "footer",
                }}
                className="footer-link"
              >
                View the menu
              </TrackedLink>
              <TrackedLink
                href={location.contact.websiteUrl}
                event="website_click"
                eventParams={{
                  location_id: location.id,
                  location_name: location.name,
                  placement: "footer",
                }}
                className="footer-link"
              >
                Official website
              </TrackedLink>
              <TrackedLink
                href={location.contact.appleMapsUrl}
                event="directions_click"
                eventParams={{
                  location_id: location.id,
                  location_name: location.name,
                  placement: "footer",
                  provider: "apple_maps",
                }}
                className="footer-link"
              >
                Apple Maps
              </TrackedLink>
            </div>
          </div>

          <div className="site-footer__bottom">
            <p>
              © {year} {location.legalName}. All rights reserved.
            </p>
            <p>
              <Link href="/" className="footer-platform-link">
                Built on {SITE_NAME} <ArrowUpRight size={13} />
              </Link>
            </p>
          </div>

          {IS_DEMO && (
            <p className="demo-note">
              Demonstration location. Business details, photography and external
              links are illustrative sample data for template development. Replace
              them with verified information before launch.
            </p>
          )}
        </div>
      </footer>
    );
  }

  return (
    <footer className="site-footer site-footer--platform">
      <div className="container">
        <div className="site-footer__top site-footer__top--platform">
          <div className="site-footer__brand">
            <Brand />
            <p className="site-footer__tagline">
              A location-first hospitality platform. Built for accurate business
              information, local search and the way people actually find a table.
            </p>
            <TrackedLink
              href={`mailto:${PLATFORM_EMAIL}`}
              event="email_click"
              eventParams={{ placement: "footer", location_name: "SPINUP" }}
              className="footer-link"
            >
              <Mail size={15} />
              {PLATFORM_EMAIL}
            </TrackedLink>
          </div>

          <div className="site-footer__col">
            <h2 className="footer-heading">Locations</h2>
            {publishedLocations.map((item) => (
              <Link key={item.id} href={item.path} className="footer-link">
                {item.name}
                <span className="footer-link__meta">
                  {item.address.neighbourhood}, {item.address.city}
                </span>
              </Link>
            ))}
            <Link href="/locations" className="footer-link footer-link--strong">
              All locations
              <ArrowUpRight size={15} />
            </Link>
          </div>

          <div className="site-footer__col">
            <h2 className="footer-heading">Platform</h2>
            <Link href="/#how-it-works" className="footer-link">How it works</Link>
            <Link href="/#operators" className="footer-link">For operators</Link>
            <Link href="/#structured-data" className="footer-link">Structured data</Link>
            <Link href="/locations" className="footer-link">Location directory</Link>
          </div>

          <div className="site-footer__col">
            <h2 className="footer-heading">Start a location</h2>
            <p className="footer-copy">
              Add a verified business record, publish a canonical page and connect
              it to the places customers already search.
            </p>
            <TrackedLink
              href={`mailto:${PLATFORM_EMAIL}?subject=New%20SPINUP%20location`}
              event="email_click"
              eventParams={{ placement: "footer", location_name: "SPINUP" }}
              className="button button--primary button--small"
            >
              Talk to SPINUP
              <ArrowUpRight size={14} />
            </TrackedLink>
          </div>
        </div>

        <div className="site-footer__bottom">
          <p>© {year} {SITE_NAME}. All rights reserved.</p>
          <p>Built for local discovery.</p>
        </div>

        {IS_DEMO && (
          <p className="demo-note">
            Demonstration environment. Venue names, contact details and photography
            are illustrative sample data for template development.
          </p>
        )}
      </div>
    </footer>
  );
}
