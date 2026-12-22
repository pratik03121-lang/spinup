import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  Clock,
  Compass,
  Globe,
  Mail,
  MapPin,
  Phone,
  Utensils,
} from "@/components/icons";
import { FaqList } from "@/components/faq-list";
import { Gallery } from "@/components/gallery";
import { HoursTable } from "@/components/hours-table";
import { JsonLd } from "@/components/json-ld";
import { LocationCard } from "@/components/location-card";
import { OpenStatus } from "@/components/open-status";
import { Reviews } from "@/components/reviews";
import { SectionHeading } from "@/components/section-heading";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TrackedLink } from "@/components/tracked-link";
import {
  formatAddressLines,
  getLocationByPath,
  getMapEmbedTitle,
  getMapEmbedUrl,
  getOtherLocations,
  publishedLocations,
} from "@/lib/locations";
import { getOpenStatus } from "@/lib/hours";
import {
  buildBreadcrumbJsonLd,
  buildBusinessJsonLd,
  buildFaqJsonLd,
} from "@/lib/jsonld";
import { buildLocationMetadata } from "@/lib/seo";

type PageProps = {
  params: Promise<{
    city: string;
    neighbourhood: string;
    slug: string;
  }>;
};

async function resolveLocation(params: PageProps["params"]) {
  const { city, neighbourhood, slug } = await params;
  return getLocationByPath(city, neighbourhood, slug);
}

export function generateStaticParams() {
  return publishedLocations.map((location) => ({
    city: location.citySlug,
    neighbourhood: location.neighbourhoodSlug,
    slug: location.slug,
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const location = await resolveLocation(params);
  if (!location) {
    return {
      title: "Location not found",
      description: "The page you are looking for is not on the map.",
      robots: { index: false, follow: true },
    };
  }
  return buildLocationMetadata(location);
}

export default async function LocationPage({ params }: PageProps) {
  const location = await resolveLocation(params);
  if (!location) notFound();

  const otherLocations = getOtherLocations(location, 2);
  const ctaImage = location.images[1] ?? location.images[0];
  const mapEmbedUrl = getMapEmbedUrl(location);
  const mapEmbedTitle = getMapEmbedTitle(location);
  const addressLines = formatAddressLines(location);
  const shortReserveLabel = location.contact.reservationLabel.split(" ")[0];
  const verifiedLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${location.lastVerifiedAt}T12:00:00Z`));

  const analyticsBase = {
    location_id: location.id,
    location_name: location.name,
  };

  return (
    <>
      <SiteHeader location={location} />

      <JsonLd data={buildBusinessJsonLd(location)} id="business-schema" />
      <JsonLd data={buildBreadcrumbJsonLd(location)} id="breadcrumb-schema" />
      <JsonLd data={buildFaqJsonLd(location)} id="faq-schema" />

      <main id="main">
        <article>
          <section className="location-hero" aria-labelledby="location-title">
            <div className="location-hero__media">
              <Image
                src={location.primaryImage}
                alt={location.primaryImageAlt}
                fill
                priority
                sizes="100vw"
              />
            </div>
            <div className="location-hero__shade" aria-hidden="true" />

            <div className="container location-hero__inner">
              <p className="eyebrow location-hero__eyebrow">
                {location.category}
                <span className="dot-separator" aria-hidden="true" />
                {location.address.neighbourhood}, {location.address.city}
              </p>

              <h1 className="location-hero__title display" id="location-title">
                <span className="location-hero__name">{location.name}</span>{" "}
                <span className="location-hero__subtitle">
                  {location.category} in {location.address.neighbourhood},{" "}
                  {location.address.city}
                </span>
              </h1>

              <p className="location-hero__lede">{location.shortDescription}</p>

              <div className="location-hero__actions">
                <TrackedLink
                  href={location.contact.reservationUrl}
                  event="reservation_click"
                  eventParams={{ ...analyticsBase, placement: "hero" }}
                  className="button button--primary"
                >
                  {location.contact.reservationLabel}
                  <ArrowUpRight size={16} />
                </TrackedLink>
                <TrackedLink
                  href={location.contact.googleMapsUrl}
                  event="directions_click"
                  eventParams={{ ...analyticsBase, placement: "hero", provider: "google_maps" }}
                  className="button button--outline-light"
                >
                  <MapPin size={16} />
                  Directions
                </TrackedLink>
                <TrackedLink
                  href={location.contact.menuUrl}
                  event="menu_click"
                  eventParams={{ ...analyticsBase, placement: "hero" }}
                  className="button button--ghost-light"
                >
                  View menu
                </TrackedLink>
              </div>

              <div className="location-hero__meta">
                <OpenStatus
                  hours={location.hours}
                  initialStatus={getOpenStatus(location)}
                  variant="hero"
                />

                <TrackedLink
                  href={`tel:${location.contact.phone}`}
                  event="call_click"
                  eventParams={{ ...analyticsBase, placement: "hero" }}
                  className="hero-meta-link"
                >
                  <Phone size={15} />
                  {location.contact.phoneDisplay}
                </TrackedLink>

                <TrackedLink
                  href={location.contact.googleMapsUrl}
                  event="directions_click"
                  eventParams={{ ...analyticsBase, placement: "hero_address", provider: "google_maps" }}
                  className="hero-meta-link"
                >
                  <MapPin size={15} />
                  {location.address.street}, {location.address.neighbourhood}
                </TrackedLink>

                <span className="hero-meta-text">
                  {location.priceRange} · {location.cuisine.join(" · ")}
                </span>
              </div>
            </div>

            <a href="#story" className="location-hero__scroll" aria-label="Scroll to the story">
              <span>Scroll</span>
              <span className="location-hero__scroll-line" aria-hidden="true" />
            </a>
          </section>

          <section className="section" id="story">
            <div className="container">
              <SectionHeading
                index="01"
                label="The room"
                title={location.tagline}
                intro={<p>{location.concept}</p>}
              />

              <div className="story-grid">
                <div className="story-prose">
                  {location.description.map((paragraph, index) => (
                    <p key={paragraph} className={index === 0 ? "story-lead" : undefined}>
                      {paragraph}
                    </p>
                  ))}
                  <p className="story-signoff">
                    {location.name}, est. {location.establishedYear}
                  </p>
                </div>

                <aside className="story-aside" aria-label="About the experience">
                  <div className="story-detail">
                    <span className="story-detail__label">The atmosphere</span>
                    <p>{location.atmosphere}</p>
                  </div>
                  <div className="story-detail">
                    <span className="story-detail__label">The experience</span>
                    <p>{location.experience}</p>
                  </div>
                  <div className="story-detail">
                    <span className="story-detail__label">Worth knowing</span>
                    <ul className="detail-list">
                      {location.uniqueDetails.map((detail) => (
                        <li key={detail}>
                          <Check size={14} />
                          {detail}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p className="story-verified">
                    Information verified {verifiedLabel}
                  </p>
                </aside>
              </div>
            </div>
          </section>

          <section className="section section--dark menu-section" id="menu">
            <div className="container">
              <SectionHeading
                tone="dark"
                index="02"
                label="Food & drink"
                title={
                  <>
                    The kitchen and the bar,
                    <br />
                    <em>in balance.</em>
                  </>
                }
                intro={<p>{location.menu.intro}</p>}
              />

              <div className="menu-actions">
                <span className="menu-actions__meta">
                  <Utensils size={15} />
                  {location.cuisine.join(" · ")} · {location.priceRange}
                </span>
                <TrackedLink
                  href={location.contact.menuUrl}
                  event="menu_click"
                  eventParams={{ ...analyticsBase, placement: "menu_section" }}
                  className="button button--outline-light button--small"
                >
                  Menu &amp; prices
                  <ArrowUpRight size={14} />
                </TrackedLink>
              </div>

              <div className="menu-grid">
                {location.menu.sections.map((section) => (
                  <div className="menu-group" key={section.title}>
                    <div className="menu-group__head">
                      <h3>{section.title}</h3>
                      <p>{section.description}</p>
                    </div>
                    <ul className="menu-list">
                      {section.items.map((item) => (
                        <li className="menu-item" key={item.name}>
                          <div className="menu-item__top">
                            <span className="menu-item__name">
                              {item.name}
                              {item.signature && (
                                <span className="signature-tag">Signature</span>
                              )}
                            </span>
                            {item.price && (
                              <span className="menu-item__price">{item.price}</span>
                            )}
                          </div>
                          <p className="menu-item__desc">{item.description}</p>
                          {item.dietary.length > 0 && (
                            <p className="menu-item__dietary">
                              {item.dietary.map((tag) => (
                                <span key={tag}>{tag}</span>
                              ))}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="menu-dietary">
                <span className="menu-dietary__label">Dietary notes</span>
                <ul>
                  {location.dietaryNotes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <section className="section" id="visit">
            <div className="container">
              <SectionHeading
                index="03"
                label="Find us"
                title={
                  <>
                    On {location.address.street}, in{" "}
                    <em>{location.address.neighbourhood}.</em>
                  </>
                }
                intro={<p>{location.neighbourhoodIntro}</p>}
              />

              <div className="visit-grid">
                <div className="visit-copy">
                  <div className="address-block">
                    <p className="eyebrow">Address</p>
                    <address>
                      <TrackedLink
                        href={location.contact.googleMapsUrl}
                        event="directions_click"
                        eventParams={{
                          ...analyticsBase,
                          placement: "address",
                          provider: "google_maps",
                        }}
                      >
                        {location.address.street}
                      </TrackedLink>
                      <span>
                        {location.address.neighbourhood}, {location.address.city}{" "}
                        {location.address.postalCode}
                      </span>
                      <span>
                        {location.address.region}, {location.address.country}
                      </span>
                    </address>
                  </div>

                  <div className="visit-actions">
                    <TrackedLink
                      href={location.contact.googleMapsUrl}
                      event="directions_click"
                      eventParams={{ ...analyticsBase, placement: "visit", provider: "google_maps" }}
                      className="button button--primary"
                    >
                      <MapPin size={16} />
                      Google Maps
                    </TrackedLink>
                    <TrackedLink
                      href={location.contact.appleMapsUrl}
                      event="directions_click"
                      eventParams={{ ...analyticsBase, placement: "visit", provider: "apple_maps" }}
                      className="button button--outline"
                    >
                      <Compass size={16} />
                      Apple Maps
                    </TrackedLink>
                    <TrackedLink
                      href={`tel:${location.contact.phone}`}
                      event="call_click"
                      eventParams={{ ...analyticsBase, placement: "visit" }}
                      className="button button--outline"
                    >
                      <Phone size={16} />
                      Call
                    </TrackedLink>
                  </div>

                  <div className="contact-list">
                    <TrackedLink
                      href={`tel:${location.contact.phone}`}
                      event="call_click"
                      eventParams={{ ...analyticsBase, placement: "contact_list" }}
                      className="contact-row"
                    >
                      <Phone size={16} />
                      <span>
                        <small>Telephone</small>
                        {location.contact.phoneDisplay}
                      </span>
                      <ArrowUpRight size={15} />
                    </TrackedLink>
                    <TrackedLink
                      href={`mailto:${location.contact.email}`}
                      event="email_click"
                      eventParams={{ ...analyticsBase, placement: "contact_list" }}
                      className="contact-row"
                    >
                      <Mail size={16} />
                      <span>
                        <small>Email</small>
                        {location.contact.email}
                      </span>
                      <ArrowUpRight size={15} />
                    </TrackedLink>
                    <TrackedLink
                      href={location.contact.websiteUrl}
                      event="website_click"
                      eventParams={{ ...analyticsBase, placement: "contact_list" }}
                      className="contact-row"
                    >
                      <Globe size={16} />
                      <span>
                        <small>Website</small>
                        {location.contact.websiteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                      </span>
                      <ArrowUpRight size={15} />
                    </TrackedLink>
                    <TrackedLink
                      href={location.contact.menuUrl}
                      event="menu_click"
                      eventParams={{ ...analyticsBase, placement: "contact_list" }}
                      className="contact-row"
                    >
                      <Utensils size={16} />
                      <span>
                        <small>Menu</small>
                        Food, drinks and dietary notes
                      </span>
                      <ArrowUpRight size={15} />
                    </TrackedLink>
                  </div>

                  <div className="visit-columns">
                    <div className="visit-block">
                      <h3>Nearby</h3>
                      <ul className="landmark-list">
                        {location.landmarks.map((landmark) => (
                          <li key={landmark.name}>
                            <span className="landmark-list__name">{landmark.name}</span>
                            <span className="landmark-list__distance">{landmark.distance}</span>
                            <p>{landmark.note}</p>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="visit-block">
                      <h3>Getting here</h3>
                      <ul className="transport-list">
                        {location.transport.map((option) => (
                          <li key={option.mode}>
                            <span>{option.mode}</span>
                            <p>{option.detail}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="map-card">
                  <div className="map-frame">
                    <iframe
                      src={mapEmbedUrl}
                      title={mapEmbedTitle}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      allowFullScreen
                    />
                  </div>
                  <div className="map-caption">
                    <span>
                      <MapPin size={14} />
                      {location.name}, {location.address.neighbourhood}
                    </span>
                    <TrackedLink
                      href={location.contact.googleMapsUrl}
                      event="directions_click"
                      eventParams={{
                        ...analyticsBase,
                        placement: "map_caption",
                        provider: "google_maps",
                      }}
                    >
                      Open larger map
                      <ArrowUpRight size={14} />
                    </TrackedLink>
                  </div>
                  <p className="map-note">
                    {addressLines.join(" · ")}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="section section--tint" id="hours">
            <div className="container">
              <SectionHeading
                index="04"
                label="Opening hours"
                title={
                  <>
                    The week,
                    <br />
                    <em>in hours.</em>
                  </>
                }
                intro={
                  <p>
                    Day-by-day hours, upcoming holidays and temporary changes are
                    updated from the same record that powers the page metadata.
                  </p>
                }
              />

              <HoursTable location={location} />
            </div>
          </section>

          <section className="section" id="gallery">
            <div className="container">
              <SectionHeading
                index="05"
                label="Gallery"
                title={
                  <>
                    The room, the plates,
                    <br />
                    <em>the light.</em>
                  </>
                }
                intro={
                  <p>
                    Exterior, interior, food, drinks and atmosphere — photography with
                    descriptive alt text and useful filenames, not a stock carousel.
                  </p>
                }
              />

              <Gallery images={location.images} name={location.name} />
            </div>
          </section>

          <section className="section section--dark" id="reviews">
            <div className="container">
              <SectionHeading
                tone="dark"
                index="06"
                label="Reputation"
                title={
                  <>
                    Guest feedback,
                    <br />
                    <em>verified elsewhere.</em>
                  </>
                }
                intro={
                  <p>
                    We link to the platforms where guests actually review the venue.
                    We do not write quotes, invent ratings or mark up reviews as our
                    own.
                  </p>
                }
              />

              <Reviews location={location} />
            </div>
          </section>

          <section className="section" id="faq">
            <div className="container">
              <div className="faq-layout">
                <div className="faq-side">
                  <p className="section-kicker">
                    <span className="section-kicker__index">07</span>
                    <span>Good to know</span>
                  </p>
                  <h2 className="display faq-title">
                    Questions,
                    <br />
                    <em>answered.</em>
                  </h2>
                  <p className="faq-intro">
                    The practical details guests ask before they book: where to find
                    us, when we are open, parking, accessibility and dietary needs.
                  </p>

                  <div className="faq-contact">
                    <p>Still deciding?</p>
                    <TrackedLink
                      href={`tel:${location.contact.phone}`}
                      event="call_click"
                      eventParams={{ ...analyticsBase, placement: "faq" }}
                      className="faq-contact__row"
                    >
                      <Phone size={16} />
                      {location.contact.phoneDisplay}
                    </TrackedLink>
                    <TrackedLink
                      href={`mailto:${location.contact.email}`}
                      event="email_click"
                      eventParams={{ ...analyticsBase, placement: "faq" }}
                      className="faq-contact__row"
                    >
                      <Mail size={16} />
                      {location.contact.email}
                    </TrackedLink>
                  </div>
                </div>

                <FaqList faqs={location.faqs} />
              </div>
            </div>
          </section>

          <section className="final-cta">
            <div className="final-cta__media">
              <Image
                src={ctaImage.src}
                alt={ctaImage.alt}
                fill
                sizes="100vw"
                loading="lazy"
              />
            </div>
            <div className="final-cta__shade" aria-hidden="true" />
            <div className="container final-cta__inner">
              <p className="eyebrow">Plan a visit</p>
              <h2 className="display final-cta__title">
                Save a table at
                <br />
                <em>{location.name}.</em>
              </h2>
              <p className="final-cta__copy">{location.tagline}</p>

              <div className="final-cta__actions">
                <TrackedLink
                  href={location.contact.reservationUrl}
                  event="reservation_click"
                  eventParams={{ ...analyticsBase, placement: "final_cta" }}
                  className="button button--primary"
                >
                  <Calendar size={16} />
                  {location.contact.reservationLabel}
                </TrackedLink>
                <TrackedLink
                  href={`tel:${location.contact.phone}`}
                  event="call_click"
                  eventParams={{ ...analyticsBase, placement: "final_cta" }}
                  className="button button--outline-light"
                >
                  <Phone size={16} />
                  {location.contact.phoneDisplay}
                </TrackedLink>
                <TrackedLink
                  href={location.contact.googleMapsUrl}
                  event="directions_click"
                  eventParams={{
                    ...analyticsBase,
                    placement: "final_cta",
                    provider: "google_maps",
                  }}
                  className="button button--ghost-light"
                >
                  <MapPin size={16} />
                  Directions
                </TrackedLink>
              </div>

              <div className="final-cta__foot">
                <span>{addressLines.slice(0, 2).join(", ")}</span>
                <span className="final-cta__dot" aria-hidden="true" />
                <span>
                  <Clock size={14} />
                  See opening hours
                </span>
              </div>
            </div>
          </section>

          <section className="section section--tight">
            <div className="container">
              <div className="nearby-head">
                <div>
                  <p className="eyebrow">More from the network</p>
                  <h2 className="display nearby-title">Another room, another night.</h2>
                </div>
                <Link href="/locations" className="text-link">
                  All locations
                  <ArrowRight size={16} />
                </Link>
              </div>

              <div className="location-grid location-grid--two">
                {otherLocations.map((other) => (
                  <LocationCard key={other.id} location={other} />
                ))}
              </div>
            </div>
          </section>
        </article>
      </main>

      <SiteFooter location={location} />

      <nav className="mobile-actions" aria-label="Quick actions">
        <TrackedLink
          href={location.contact.reservationUrl}
          event="reservation_click"
          eventParams={{ ...analyticsBase, placement: "mobile_sticky" }}
          className="mobile-action mobile-action--primary"
        >
          <Calendar size={18} />
          <span>{shortReserveLabel}</span>
        </TrackedLink>
        <TrackedLink
          href={location.contact.googleMapsUrl}
          event="directions_click"
          eventParams={{
            ...analyticsBase,
            placement: "mobile_sticky",
            provider: "google_maps",
          }}
          className="mobile-action"
        >
          <MapPin size={18} />
          <span>Directions</span>
        </TrackedLink>
        <TrackedLink
          href={`tel:${location.contact.phone}`}
          event="call_click"
          eventParams={{ ...analyticsBase, placement: "mobile_sticky" }}
          className="mobile-action"
        >
          <Phone size={18} />
          <span>Call</span>
        </TrackedLink>
      </nav>
    </>
  );
}
