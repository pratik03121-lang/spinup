import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Compass, MapPin, Spark } from "@/components/icons";
import { JsonLd } from "@/components/json-ld";
import { LocationCard } from "@/components/location-card";
import { SectionHeading } from "@/components/section-heading";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TrackedLink } from "@/components/tracked-link";
import { buildLocationsItemListJsonLd, buildWebsiteJsonLd } from "@/lib/jsonld";
import {
  getFeaturedLocations,
  getLocationStats,
  publishedLocations,
} from "@/lib/locations";
import { buildPageMetadata } from "@/lib/seo";
import { PLATFORM_EMAIL, SITE_NAME } from "@/lib/site";

const featured = getFeaturedLocations();
const stats = getLocationStats();
const heroLocation = featured[0] ?? publishedLocations[0];

export const metadata = buildPageMetadata({
  title: "SPINUP Locations | Hospitality, found.",
  description:
    "A location-first hospitality platform for bars, restaurants and cafés. Accurate business information, structured data, maps and hours built for local discovery.",
  path: "/",
  image: heroLocation?.seo.ogImage ?? "/images/the-green-room-hero.webp",
  absoluteTitle: true,
});

export default function HomePage() {
  const example = heroLocation;

  const snippet = example
    ? JSON.stringify(
        {
          "@context": "https://schema.org",
          "@type": example.schemaType,
          "@id": `${example.path}#business`,
          name: example.name,
          address: {
            "@type": "PostalAddress",
            streetAddress: example.address.street,
            addressLocality: example.address.city,
            addressRegion: example.address.region,
            postalCode: example.address.postalCode,
            addressCountry: example.address.countryCode,
          },
          geo: {
            "@type": "GeoCoordinates",
            latitude: example.geo.latitude,
            longitude: example.geo.longitude,
          },
          servesCuisine: example.cuisine,
          openingHoursSpecification: "[…]",
          hasMap: "[…]",
        },
        null,
        2,
      )
    : "";

  return (
    <>
      <SiteHeader />

      <main id="main">
        <section className="platform-hero">
          <div className="container">
            <div className="platform-hero__top">
              <p className="eyebrow">
                <Spark size={13} />
                A location system for hospitality
              </p>
              <span className="platform-hero__edition">Edition 01 / Miami</span>
            </div>

            <h1 className="display platform-hero__title">
              Great rooms,
              <br />
              <em>found.</em>
            </h1>

            <div className="platform-hero__row">
              <p className="platform-hero__lede">
                The places worth crossing town for deserve a page that knows exactly
                where they are. SPINUP connects a verified business record to a
                fast, crawlable, location-first landing page.
              </p>
              <div className="platform-hero__actions">
                <Link href="/locations" className="button button--primary">
                  Explore the rooms
                  <ArrowRight size={16} />
                </Link>
                <a href="#how-it-works" className="button button--outline">
                  How it works
                </a>
              </div>
            </div>

            <div className="platform-hero__collage">
              {featured.slice(0, 3).map((location, index) => (
                <TrackedLink
                  key={location.id}
                  href={location.path}
                  event="location_card_click"
                  eventParams={{
                    location_id: location.id,
                    location_name: location.name,
                    placement: "home_hero",
                  }}
                  className={`collage-card collage-card--${index + 1}`}
                >
                  <div className="collage-card__media">
                    <Image
                      src={location.primaryImage}
                      alt={location.primaryImageAlt}
                      fill
                      sizes="(max-width: 900px) 80vw, 33vw"
                      priority={index === 0}
                    />
                  </div>
                  <div className="collage-card__body">
                    <div>
                      <span className="collage-card__place">
                        {location.address.neighbourhood}, {location.address.city}
                      </span>
                      <strong>{location.name}</strong>
                    </div>
                    <span className="collage-card__arrow" aria-hidden="true">
                      <ArrowUpRight size={17} />
                    </span>
                  </div>
                </TrackedLink>
              ))}
            </div>

            <div className="platform-stats">
              <div>
                <strong>{String(stats.locations).padStart(2, "0")}</strong>
                <span>rooms in the network</span>
              </div>
              <div>
                <strong>{String(stats.neighbourhoods).padStart(2, "0")}</strong>
                <span>neighbourhoods mapped</span>
              </div>
              <div>
                <strong>01</strong>
                <span>template, every location</span>
              </div>
              <div className="platform-stats__note">
                <Compass size={18} />
                <span>Entity-first SEO. One source of truth.</span>
              </div>
            </div>
          </div>

          <div className="marquee" aria-hidden="true">
            <div className="marquee__track">
              {[0, 1].map((copy) => (
                <span className="marquee__group" key={copy}>
                  <span>Restaurants</span>
                  <span className="marquee__dot" />
                  <span>Bars</span>
                  <span className="marquee__dot" />
                  <span>Cafés</span>
                  <span className="marquee__dot" />
                  <span>Coffee bars</span>
                  <span className="marquee__dot" />
                  <span>Wine bars</span>
                  <span className="marquee__dot" />
                  <span>Bakeries</span>
                  <span className="marquee__dot" />
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="locations">
          <div className="container">
            <SectionHeading
              index="01"
              label="The directory"
              title={
                <>
                  Three rooms worth
                  <br />
                  <em>the trip.</em>
                </>
              }
              intro={
                <p>
                  Each landing page is generated from the same location database:
                  unique URL, unique metadata, accurate map pin and the full story
                  behind the room.
                </p>
              }
            />

            <div className="location-grid">
              {publishedLocations.map((location) => (
                <LocationCard
                  key={location.id}
                  location={location}
                />
              ))}
            </div>

            <div className="section-tail">
              <Link href="/locations" className="text-link">
                View the full directory
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>

        <section className="section section--tint" id="how-it-works">
          <div className="container">
            <SectionHeading
              index="02"
              label="How it works"
              title={
                <>
                  One record.
                  <br />
                  <em>A whole presence.</em>
                </>
              }
              intro={
                <p>
                  The template is the product. The database is the business. Add a
                  verified location and the page, metadata, map links and structured
                  data are generated together.
                </p>
              }
            />

            <ol className="steps">
              <li className="step">
                <span className="step__index">01</span>
                <h3>Add the verified record</h3>
                <p>
                  Business identity, address, coordinates, hours, cuisine, menu,
                  photography and official profiles — validated before publish.
                </p>
                <span className="step__meta">Database → business + location</span>
              </li>
              <li className="step">
                <span className="step__index">02</span>
                <h3>Publish the canonical page</h3>
                <p>
                  A descriptive URL, unique title and description, crawlable content,
                  internal links, Open Graph image and an XML sitemap entry.
                </p>
                <span className="step__meta">/locations/city/neighbourhood/venue</span>
              </li>
              <li className="step">
                <span className="step__index">03</span>
                <h3>Connect the outside world</h3>
                <p>
                  JSON-LD, Google and Apple Maps directions, review-platform links and
                  click tracking for calls, menus, bookings and visits.
                </p>
                <span className="step__meta">Search → map → table</span>
              </li>
            </ol>
          </div>
        </section>

        <section className="section section--dark" id="structured-data">
          <div className="container">
            <SectionHeading
              tone="dark"
              index="03"
              label="Structured data"
              title={
                <>
                  The page is the
                  <br />
                  <em>source of truth.</em>
                </>
              }
              intro={
                <p>
                  Visible content and JSON-LD are generated from the same database.
                  Business identity, address, coordinates and hours cannot drift apart.
                </p>
              }
            />

            <div className="structured-grid">
              <div className="structured-copy">
                <ul className="feature-list">
                  <li>
                    <Check size={16} />
                    <div>
                      <strong>Specific business type</strong>
                      <span>Restaurant, BarOrPub, CafeOrCoffeeShop or LocalBusiness.</span>
                    </div>
                  </li>
                  <li>
                    <Check size={16} />
                    <div>
                      <strong>Place, not approximation</strong>
                      <span>Verified coordinates, PostalAddress and a functioning map link.</span>
                    </div>
                  </li>
                  <li>
                    <Check size={16} />
                    <div>
                      <strong>Opening hours that match</strong>
                      <span>Day-by-day hours and special hours rendered on-page and in schema.</span>
                    </div>
                  </li>
                  <li>
                    <Check size={16} />
                    <div>
                      <strong>Honest reputation</strong>
                      <span>No invented reviews and no self-serving rating markup.</span>
                    </div>
                  </li>
                </ul>

                <div className="structured-note">
                  <MapPin size={18} />
                  <p>
                    Every published location has its own canonical URL and sitemap
                    entry. No IDs, no query strings, no duplicate pages.
                  </p>
                </div>
              </div>

              <div className="code-panel">
                <div className="code-panel__head">
                  <span>application/ld+json</span>
                  <span>{example?.schemaType ?? "LocalBusiness"}</span>
                </div>
                <pre>
                  <code>{snippet}</code>
                </pre>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="operators">
          <div className="container">
            <div className="operators">
              <div className="operators__main">
                <p className="eyebrow">For operators</p>
                <h2 className="display operators__title">
                  Add a venue.
                  <br />
                  <em>Not a rebuild.</em>
                </h2>
                <p className="operators__intro">
                  SPINUP is built for groups that add locations faster than they can
                  launch websites. Onboard a new business with a verified record and
                  get a complete location page without touching the template.
                </p>
                <div className="operators__actions">
                  <TrackedLink
                    href={`mailto:${PLATFORM_EMAIL}?subject=New%20SPINUP%20location`}
                    event="email_click"
                    eventParams={{ placement: "operators", location_name: SITE_NAME }}
                    className="button button--primary"
                  >
                    Talk to SPINUP
                    <ArrowUpRight size={16} />
                  </TrackedLink>
                  <Link href="/locations" className="button button--outline">
                    See it live
                  </Link>
                </div>
              </div>

              <div className="operators__aside">
                <p className="operators__aside-label">What ships with every page</p>
                <ul className="operator-list">
                  <li><Check size={15} /> Unique URL + canonical</li>
                  <li><Check size={15} /> Dynamic title + description</li>
                  <li><Check size={15} /> LocalBusiness JSON-LD</li>
                  <li><Check size={15} /> Google + Apple Maps</li>
                  <li><Check size={15} /> Opening + special hours</li>
                  <li><Check size={15} /> GA4 conversion events</li>
                  <li><Check size={15} /> XML sitemap + robots.txt</li>
                  <li><Check size={15} /> Mobile-first responsive build</li>
                </ul>
                <p className="operators__aside-foot">
                  Demo network: {stats.cities} city · {stats.locations} locations ·
                  one reusable template.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
      <JsonLd data={buildWebsiteJsonLd()} id="website-schema" />
      <JsonLd data={buildLocationsItemListJsonLd()} id="home-location-list" />
    </>
  );
}
