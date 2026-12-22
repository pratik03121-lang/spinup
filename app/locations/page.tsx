import { ArrowUpRight, MapPin } from "@/components/icons";
import { JsonLd } from "@/components/json-ld";
import { LocationCard } from "@/components/location-card";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TrackedLink } from "@/components/tracked-link";
import { buildLocationsItemListJsonLd, buildWebsiteJsonLd } from "@/lib/jsonld";
import {
  getCityGroups,
  getLocationStats,
  publishedLocations,
} from "@/lib/locations";
import { buildPageMetadata } from "@/lib/seo";
import { PLATFORM_EMAIL } from "@/lib/site";

const stats = getLocationStats();
const cityGroups = getCityGroups();

export const metadata = buildPageMetadata({
  title: "Hospitality locations | SPINUP Locations",
  description:
    "Explore the SPINUP location directory: restaurants, bars and cafés with verified addresses, accurate maps, opening hours, menus and direct booking links.",
  path: "/locations",
  image: publishedLocations[0]?.seo.ogImage ?? "/images/the-green-room-hero.webp",
  absoluteTitle: true,
});

export default function LocationsPage() {
  return (
    <>
      <SiteHeader />

      <main id="main">
        <section className="directory-hero">
          <div className="container">
            <div className="directory-hero__top">
              <p className="eyebrow">
                <MapPin size={13} />
                The location directory
              </p>
              <span className="directory-hero__count">
                {String(stats.locations).padStart(2, "0")} places ·{" "}
                {String(stats.cities).padStart(2, "0")} city
              </span>
            </div>

            <h1 className="display directory-hero__title">
              Every room,
              <br />
              <em>in its place.</em>
            </h1>

            <div className="directory-hero__row">
              <p>
                A small, verified network of hospitality locations. Every page carries
                the real address, the right map pin, current hours and a direct route
                to the door.
              </p>
              <ul className="city-index">
                {cityGroups.map((group) => (
                  <li key={group.slug}>
                    <span>{group.name}</span>
                    <span>{String(group.locations.length).padStart(2, "0")}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="section section--tight" aria-labelledby="all-locations">
          <div className="container">
            <h2 className="sr-only" id="all-locations">
              All locations
            </h2>
            <div className="directory-grid">
              {publishedLocations.map((location, index) => (
                <LocationCard
                  key={location.id}
                  location={location}
                  priority={index < 2}
                />
              ))}
            </div>
          </div>
        </section>

        <section className="section section--tint">
          <div className="container">
            <div className="directory-cta">
              <div>
                <p className="eyebrow">For operators</p>
                <h2 className="display">Your next room, already found.</h2>
                <p>
                  Add a verified business record and publish a complete location page
                  without rebuilding the site.
                </p>
              </div>
              <TrackedLink
                href={`mailto:${PLATFORM_EMAIL}?subject=New%20SPINUP%20location`}
                event="email_click"
                eventParams={{ placement: "directory", location_name: "SPINUP" }}
                className="button button--primary"
              >
                Add a location
                <ArrowUpRight size={16} />
              </TrackedLink>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
      <JsonLd data={buildWebsiteJsonLd()} id="website-schema" />
      <JsonLd data={buildLocationsItemListJsonLd()} id="locations-list-schema" />
    </>
  );
}
