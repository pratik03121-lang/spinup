import Image from "next/image";
import { defaultLabels } from "@/lib/sites/labels";
import { industryFor, catalogPage } from "@/lib/sites/industry";
import { SectionFrame } from "./section-frame";
import { HeroCarousel } from "./hero-carousel";
import { SiteForms } from "./site-forms";
import { ShopSection } from "./shop-section";
import { planFor } from "@/lib/sites/plans";
import { SocialLinks } from "./social-links";
import { defaultForms } from "@/lib/sites/forms";
import { resolveCta } from "@/lib/sites/cta";
import { ArrowUpRight, Calendar, Compass, Mail, MapPin, Phone } from "@/components/icons";
import { OpenStatus } from "@/components/open-status";
import { TrackedLink } from "@/components/tracked-link";
import { hrefForSite } from "@/components/site/tenant-header";
import {
  formatOpeningDay,
  formatPeriods,
  formatSpecialDate,
  getOpenStatus,
  getUpcomingSpecialHours,
} from "@/lib/hours";
import type { AnalyticsEvent } from "@/lib/analytics";
import type { Site, SiteImage, SiteSection, Theme } from "@/lib/sites/types";

type SectionProps = {
  site: Site;
  section: SiteSection;
  theme: Theme;
  basePath: string;
  priority?: boolean;
  pageSlug?: string;
};

function eventForHref(href: string | undefined): AnalyticsEvent {
  if (!href) return "website_click";
  if (/maps\.|google\.com\/maps|maps\.apple/.test(href)) return "directions_click";
  if (/^mailto:/.test(href)) return "email_click";
  if (/^tel:/.test(href)) return "call_click";
  if (/reserv|opentable|sevenrooms|resy|tock/i.test(href)) return "reservation_click";
  if (/menu/.test(href)) return "menu_click";
  return "website_click";
}

function ActionLink({
  href,
  label,
  site,
  basePath,
  variant = "primary",
  placement,
  icon,
}: {
  href?: string;
  label?: string;
  site: Site;
  basePath: string;
  variant?: "primary" | "outline" | "ghost";
  placement: string;
  icon?: React.ReactNode;
}) {
  const b = site.business;
  const profile = industryFor(b.schemaType);
  let event: AnalyticsEvent | undefined;
  if (href === "@catalog") {
    const page = catalogPage(site);
    href = b.catalogUrl || (page && `/${page.slug}`);
    label ||= page?.title || profile.catalog;
    event = profile.food ? "menu_click" : "catalog_click";
  } else if (href === "@directions") {
    href = b.contact.googleMapsUrl;
    label ||= site.labels?.mobileDirections ?? defaultLabels.mobileDirections;
    event = "directions_click";
  } else if (href === "@contact") {
    href = b.contact.reservationUrl;
    label ||= b.contact.reservationLabel;
    event = profile.food && b.acceptsReservations ? "reservation_click" : "contact_click";
  }
  if (!href || !label) return null;
  const resolvedEvent = event ?? eventForHref(href);
  const trackEventName = resolvedEvent === "call_click" ? "click_phone"
    : resolvedEvent === "directions_click" ? "click_directions"
    : resolvedEvent === "menu_click" || resolvedEvent === "catalog_click" ? "click_catalog"
    : resolvedEvent === "social_click" ? "click_social"
    : resolvedEvent === "review_click" ? "click_review"
    : variant === "primary" ? "click_cta_primary"
    : variant === "outline" ? "click_cta_secondary"
    : undefined;
  return (
    <TrackedLink
      href={hrefForSite(href, basePath)}
      className={`t-button t-button--${variant}`}
      event={resolvedEvent}
      eventParams={{ location_name: site.business.name, placement, site_id: site.id, site_slug: site.slug, page_path: placement }}
      data-track-event={trackEventName}
      data-track-placement={placement}
      data-track-label={label}
      data-track-kind={resolvedEvent === "directions_click" ? "directions" : undefined}
    >
      {icon}
      {label}
    </TrackedLink>
  );
}

function Heading({
  section,
  tone = "light",
}: {
  section: SiteSection;
  tone?: "light" | "dark";
}) {
  if (!section.eyebrow && !section.title && !section.emphasis) return null;
  return (
    <div className={`t-heading t-heading--${tone}`}>
      {section.eyebrow && <p className="t-kicker">{section.eyebrow}</p>}
      {(section.title || section.emphasis) && (
        <h2 className="t-display t-heading__title">
          {section.title}
          {section.emphasis && <em>{section.emphasis}</em>}
        </h2>
      )}
    </div>
  );
}

function Body({ lines, className }: { lines?: string[]; className?: string }) {
  if (!lines || lines.length === 0) return null;
  return (
    <div className={className ?? "t-prose"}>
      {lines.map((paragraph, index) => (
        <p key={`${index}-${paragraph.slice(0, 12)}`}>{paragraph}</p>
      ))}
    </div>
  );
}

function Hero({ site, section, theme, basePath, priority }: SectionProps) {
  const business = site.business;
  const image = section.image || theme.tokens.heroImage || business.primaryImage;
  const imageAlt = section.imageAlt ?? (section.image ? "" : theme.tokens.heroImage ? theme.tokens.heroAlt : business.primaryImageAlt);
  const style = section.heroStyle ?? theme.tokens.heroStyle;
  const supportsCarousel = theme.tier === "2.0" || theme.tier === "3.0";
  const defaultSlides: SiteImage[] = [
    { id: `hero-${section.id}`, src: image, alt: imageAlt ?? "", caption: "" },
    ...business.images.filter((photo) => photo.src !== image).slice(0, 4),
  ];
  const slides = section.items && section.items.length > 1 ? section.items : defaultSlides;

  return (
    <section className={`t-hero t-hero--${style}`} id={section.id}>
      {(style !== "minimal" || supportsCarousel) && <div className="t-hero__media">
        {supportsCarousel
          ? <HeroCarousel slides={slides} priority={priority} />
          : <Image src={image} alt={imageAlt ?? ""} fill priority={priority} sizes="100vw" />}
      </div>}
      <div className="t-hero__shade" aria-hidden="true" />
      <div className="t-shell t-hero__inner">
        <p className="t-kicker t-kicker--light">
          {section.eyebrow ||
            `${business.category} · ${business.address.neighbourhood}, ${business.address.city}`}
        </p>
        <h1 className="t-display t-hero__title">
          {section.title}
          {section.emphasis && <> <em>{section.emphasis}</em></>}
        </h1>
        <Body lines={section.body?.length ? section.body : [business.shortDescription]} className="t-hero__lede" />
        <div className="t-actions">
          <ActionLink
            href={section.primaryHref}
            label={section.primaryLabel}
            site={site}
            basePath={basePath}
            placement="tenant_hero"
          />
          <ActionLink
            href={section.secondaryHref}
            label={section.secondaryLabel}
            site={site}
            basePath={basePath}
            variant="outline"
            placement="tenant_hero"
          />
        </div>
        <div className="t-hero__meta">
          <OpenStatus
            hours={business.hours}
            initialStatus={getOpenStatus({ hours: business.hours })}
            variant="hero"
          />
          <TrackedLink event="call_click" eventParams={{ location_name: business.name }} href={`tel:${business.contact.phone.replace(/\s+/g, "")}`} className="t-hero__meta-link">
            <Phone size={15} />
            {business.contact.phoneDisplay}
          </TrackedLink>
          <span className="t-hero__meta-text">
            {business.address.street}, {business.address.neighbourhood}
          </span>
        </div>
      </div>
    </section>
  );
}

function TextSection({ site, section, basePath }: SectionProps) {
  const image = section.image;
  const layout = section.layout || "image-right";

  return (
    <section className={`t-section t-text t-text--${layout}`} id={section.id}>
      <div className="t-shell t-text__grid">
        <div className="t-text__copy">
          <Heading section={section} />
          <Body lines={section.body?.length ? section.body : section.id === "story" ? site.business.description : undefined} />
          {(section.primaryLabel || section.secondaryLabel) && <div className="t-actions">
            <ActionLink site={site} basePath={basePath} placement="tenant_text" href={section.primaryHref} label={section.primaryLabel} />
            <ActionLink site={site} basePath={basePath} placement="tenant_text" href={section.secondaryHref} label={section.secondaryLabel} variant="outline" />
          </div>}
        </div>
        {image && (
          <figure className="t-text__media">
            <Image
              src={image}
              alt={section.imageAlt || ""}
              fill
              sizes="(max-width: 840px) 100vw, 50vw"
              loading="lazy"
            />
          </figure>
        )}
      </div>
    </section>
  );
}

function GallerySection({ site, section }: SectionProps) {
  const images = section.items && section.items.length > 0 ? section.items : site.business.images;
  if (!images.length) return null;

  return (
    <section className="t-section t-gallery" id={section.id}>
      <div className="t-shell">
        <Heading section={section} />
        <Body lines={section.body} />
        <div className="t-gallery__grid">
          {images.map((image, index) => (
            <figure className={`t-gallery__item t-gallery__item--${(index % 5) + 1}`} key={image.id}>
              <div className="t-gallery__media">
                <Image
                  src={image.src}
                  alt={image.alt}
                  fill
                  sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"
                  loading="lazy"
                />
              </div>
              {image.caption && <figcaption>{image.caption}</figcaption>}
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

function MenuSection({ site, section, basePath }: SectionProps) {
  const menu = site.business.menu;
  const profile = industryFor(site.business.schemaType);

  return (
    <section className={`t-section t-menu t-menu--${profile.key}`} id={section.id}>
      <div className="t-shell">
        <Heading section={section} />
        <Body lines={section.body?.length ? section.body : [menu.intro]} className="t-menu__intro" />
        <p className="t-note">{[...(profile.food ? site.business.cuisine : []), site.business.priceRange].filter(Boolean).join(" · ")}</p>
        {menu.sections.length === 0 ? (
          <p className="t-empty">{site.labels?.emptyMenu ?? defaultLabels.emptyMenu}</p>
        ) : (
          <div className="t-menu__grid">
            {menu.sections.map((group) => (
              <div className="t-menu__group" key={group.title}>
                <h3>{group.title}</h3>
                {group.description && <p className="t-menu__group-desc">{group.description}</p>}
                <ul>
                  {group.items.map((item) => (
                    <li key={`${group.title}-${item.name}`}>
                      {item.image && <Image src={item.image} alt={item.imageAlt || item.name} width={640} height={440}
                        sizes="(max-width: 700px) 90vw, 33vw" loading="lazy"
                        style={{ width: "100%", height: "auto", aspectRatio: "16 / 11", objectFit: "cover", marginBottom: "1rem", borderRadius: "var(--site-radius)" }} />}
                      <div className="t-menu__row">
                        <span className="t-menu__name">
                          {item.url ? <TrackedLink href={item.url} event={profile.food ? "menu_click" : "catalog_click"}
                            eventParams={{ location_name: site.business.name, item_name: item.name }}>{item.name} ↗</TrackedLink> : item.name}
                          {item.signature && <span className="t-tag">{site.labels?.signature ?? defaultLabels.signature}</span>}
                        </span>
                        {item.price && <span className="t-menu__price">{item.price}</span>}
                      </div>
                      <p>{item.description}</p>
                      {item.dietary.length > 0 && (
                        <p className="t-menu__dietary">{item.dietary.join(" · ")}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        {section.note && <p className="t-note">{section.note}</p>}
        {site.business.catalogUrl && <ActionLink site={site} basePath={basePath} placement="catalog" href="@catalog" label={`View ${profile.catalog.toLowerCase()}`} />}
      </div>
    </section>
  );
}

function HoursSection({ site, section }: SectionProps) {
  const business = site.business;
  const upcoming = getUpcomingSpecialHours({ hours: business.hours });

  return (
    <section className="t-section t-hours" id={section.id}>
      <div className="t-shell">
        <Heading section={section} />
        <Body lines={section.body?.length ? section.body : [business.hours.note]} className="t-hours__intro" />
        <div className="t-hours__grid">
          <div className="t-hours__status">
            <OpenStatus
              hours={business.hours}
              initialStatus={getOpenStatus({ hours: business.hours })}
              variant="panel"
            />
            <p className="t-note">All hours are shown in local time{business.hours.timezone ? ` (${business.hours.timezone.replaceAll("_", " ")})` : ""}.</p>
            {business.hours.temporaryClosure && (
              <div className="t-notice">
                <strong>{site.labels?.closure ?? defaultLabels.closure}</strong>
                <p>
                  {formatSpecialDate(business.hours.temporaryClosure.start)} –{" "}
                  {formatSpecialDate(business.hours.temporaryClosure.end)}:{" "}
                  {business.hours.temporaryClosure.reason}
                </p>
              </div>
            )}
          </div>
          <div className="t-hours__table-wrap">
            <table className="t-hours__table">
              <caption className="sr-only">
                Opening hours for {business.name}
              </caption>
              <tbody>
                {business.hours.days.map((day) => (
                  <tr key={day.day} className={day.closed ? "is-closed" : undefined}>
                    <th scope="row">{day.day}</th>
                    <td>{formatOpeningDay(day)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {upcoming.length > 0 && (
          <div className="t-special">
            <h3>{site.labels?.special ?? defaultLabels.special}</h3>
            <ul>
              {upcoming.map((entry) => (
                <li key={entry.date}>
                  <span>{formatSpecialDate(entry.date)}</span>
                  <span>{entry.closed ? "Closed" : formatPeriods(entry.periods)}</span>
                  <span>{entry.note}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

function LocationSection({ site, section, basePath }: SectionProps) {
  const business = site.business;
  const query = business.verified !== false && (business.geo.latitude || business.geo.longitude)
    ? `${business.geo.latitude},${business.geo.longitude}`
    : `${business.address.street}, ${business.address.city}, ${business.address.region} ${business.address.postalCode}`;
  const mapSrc = `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;

  return (
    <section className="t-section t-location" id={section.id}>
      <div className="t-shell">
        <Heading section={section} />
        <Body lines={section.body} />
        <div className="t-location__grid">
          <div className="t-location__copy">
            <address>
              <TrackedLink event="directions_click" eventParams={{ location_name: business.name }} href={business.contact.googleMapsUrl}><strong>{business.address.street}</strong></TrackedLink>
              <span>
                {business.address.neighbourhood}, {business.address.city}, {business.address.region}{" "}
                {business.address.postalCode}
              </span>
              <span>{business.address.country}</span>
            </address>
            {business.landmarks && <p>{business.landmarks}</p>}
            {!!business.serviceAreas?.length && <p>Serving {business.serviceAreas.join(", ")}</p>}
            {business.transport && <p>{business.transport}</p>}
            <div className="t-actions">
              <ActionLink
                href={business.contact.googleMapsUrl}
                label={site.labels?.google ?? defaultLabels.google}
                site={site}
                basePath={basePath}
                placement="tenant_location"
                icon={<MapPin size={16} />}
              />
              <ActionLink
                href={business.contact.appleMapsUrl}
                label={site.labels?.apple ?? defaultLabels.apple}
                site={site}
                basePath={basePath}
                variant="outline"
                placement="tenant_location"
                icon={<Compass size={16} />}
              />
              <ActionLink
                href={`tel:${business.contact.phone.replace(/\s+/g, "")}`}
                label={site.labels?.call ?? defaultLabels.call}
                site={site}
                basePath={basePath}
                variant="ghost"
                placement="tenant_location"
                icon={<Phone size={16} />}
              />
            </div>
          </div>
          <div className="t-location__map">
            <iframe
              src={mapSrc}
              title={`Map showing ${business.name} at ${query}`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function FaqSection({ site, section }: SectionProps) {
  if (!site.business.faqs.length && !section.body?.length) return null;
  return (
    <section className="t-section t-faq" id={section.id}>
      <div className="t-shell t-faq__grid">
        <div>
          <Heading section={section} />
          <Body lines={section.body} />
        </div>
        <div className="t-faq__list">
          {site.business.faqs.length === 0 ? (
            <p className="t-empty">{site.labels?.emptyFaq ?? defaultLabels.emptyFaq}</p>
          ) : (
            site.business.faqs.map((faq, index) => (
              <details key={faq.question} className="t-faq__item">
                <summary>
                  <span className="t-faq__index">{String(index + 1).padStart(2, "0")}</span>
                  <span>{faq.question}</span>
                  <span className="t-faq__icon" aria-hidden="true" />
                </summary>
                <div className="t-faq__answer">
                  <p>{faq.answer}</p>
                </div>
              </details>
            ))
          )}
        </div>
      </div>
    </section>
  );
}

function CtaSection({ site, section, basePath }: SectionProps) {
  const image = section.image || site.business.primaryImage;

  return (
    <section className={`t-cta ${image ? "t-cta--image" : ""}`} id={section.id}>
      {image && (
        <div className="t-cta__media">
          <Image src={image} alt={section.imageAlt ?? ""} fill sizes="100vw" loading="lazy" />
        </div>
      )}
      <div className="t-cta__shade" aria-hidden="true" />
      <div className="t-shell t-cta__inner">
        {section.eyebrow && <p className="t-kicker t-kicker--light">{section.eyebrow}</p>}
        <h2 className="t-display t-cta__title">
          {section.title}
          {section.emphasis && <em>{section.emphasis}</em>}
        </h2>
        <Body lines={section.body} className="t-cta__body" />
        <div className="t-actions">
          <ActionLink
            href={section.primaryHref}
            label={section.primaryLabel}
            site={site}
            basePath={basePath}
            placement="tenant_cta"
            icon={<Calendar size={16} />}
          />
          <ActionLink
            href={section.secondaryHref}
            label={section.secondaryLabel}
            site={site}
            basePath={basePath}
            variant="outline"
            placement="tenant_cta"
            icon={<MapPin size={16} />}
          />
        </div>
        {section.id === "site-cta" && site.cta?.showSocial !== false && <SocialLinks site={site} />}
      </div>
    </section>
  );
}

function ContactSection({ site, section, basePath }: SectionProps) {
  const business = site.business;

  return (
    <section className="t-section t-contact" id={section.id}>
      <div className="t-shell">
        <Heading section={section} />
        <Body lines={section.body} />
        <div className="t-contact__grid">
          <TrackedLink event="call_click" eventParams={{ location_name: business.name }} className="t-contact__row" href={`tel:${business.contact.phone.replace(/\s+/g, "")}`}>
            <Phone size={17} />
            <span>
              <small>{site.labels?.phone ?? defaultLabels.phone}</small>
              {business.contact.phoneDisplay}
            </span>
            <ArrowUpRight size={15} />
          </TrackedLink>
          <TrackedLink event="email_click" eventParams={{ location_name: business.name }} className="t-contact__row" href={`mailto:${business.contact.email}`}>
            <Mail size={17} />
            <span>
              <small>{site.labels?.email ?? defaultLabels.email}</small>
              {business.contact.email}
            </span>
            <ArrowUpRight size={15} />
          </TrackedLink>
          <TrackedLink event="website_click" eventParams={{ location_name: business.name }}
            className="t-contact__row"
            href={hrefForSite(business.contact.websiteUrl, basePath)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Compass size={17} />
            <span>
              <small>{site.labels?.website ?? defaultLabels.website}</small>
              {business.contact.websiteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
            </span>
            <ArrowUpRight size={15} />
          </TrackedLink>
          <TrackedLink event={business.acceptsReservations ? "reservation_click" : "contact_click"} eventParams={{ location_name: business.name }} className="t-contact__row" href={hrefForSite(business.contact.reservationUrl, basePath)}>
            <Calendar size={17} />
            <span>
              <small>{site.labels?.reservations ?? defaultLabels.reservations}</small>
              {business.contact.reservationLabel}
            </span>
            <ArrowUpRight size={15} />
          </TrackedLink>
          <ActionLink site={site} basePath={basePath} placement="contact" href="@catalog" />
        </div>
      </div>
    </section>
  );
}

function ReviewsSection({ site, section }: SectionProps) {
  if (!site.business.reviews.length && !site.business.testimonials?.length && !section.body?.length) return null;
  return (
    <section className="t-section t-reviews" id={section.id}>
      <div className="t-shell">
        <Heading section={section} />
        <Body lines={section.body} />
        {site.business.testimonials?.map((entry, index) => <blockquote key={index} className="t-prose">
          <p>“{entry.quote}”</p>
          <cite><TrackedLink href={entry.source} event="review_click" eventParams={{ location_name: site.business.name }}>{entry.author} ↗</TrackedLink></cite>
        </blockquote>)}
        {site.business.reviews.length > 0 && (
          <div className="t-reviews__grid">
            {site.business.reviews.map((review) => (
              <TrackedLink
                key={`${review.platform}-${review.url}`}
                href={review.url}
                className="t-reviews__card"
                event="review_click"
                eventParams={{ location_name: site.business.name, platform: review.platform }}
              >
                <span className="t-reviews__platform">{review.platform}</span>
                <span className="t-reviews__label">{review.label}</span>
                <ArrowUpRight size={18} />
              </TrackedLink>
            ))}
          </div>
        )}
        <p className="t-note">
          {site.labels?.reviewNote ?? defaultLabels.reviewNote}
        </p>
      </div>
    </section>
  );
}

export function SiteSectionBlock(props: SectionProps) {
  const { section } = props;
  switch (section.type) {
    case "hero":
      return <Hero {...props} />;
    case "text":
      return <TextSection {...props} />;
    case "gallery":
      return <GallerySection {...props} />;
    case "menu":
      return <MenuSection {...props} />;
    case "hours":
      return <HoursSection {...props} />;
    case "location":
      return <LocationSection {...props} />;
    case "faq":
      return <FaqSection {...props} />;
    case "cta":
      return <CtaSection {...props} />;
    case "contact":
      return <ContactSection {...props} />;
    case "reviews":
      return <ReviewsSection {...props} />;
    case "shop":
      return planFor(props.site).onlineStore && props.site.store?.enabled ? (
        <ShopSection
          slug={props.site.slug}
          page={props.pageSlug ?? "home"}
          eyebrow={section.eyebrow}
          title={section.title}
          body={section.body}
          products={props.site.store.products ?? []}
          currency={props.site.store.currency}
          checkoutNote={props.site.store.checkoutNote}
        />
      ) : null;
    default:
      return null;
  }
}

export function SiteSections({
  site,
  theme,
  basePath,
  pageSlug,
}: {
  site: Site;
  theme: Theme;
  basePath: string;
  pageSlug: string;
}) {
  const page = site.pages.find((entry) => entry.slug === pageSlug);
  if (!page) return null;
  const cta = resolveCta(site);
  const hasOwnCta = page.sections.some((entry) => entry.type === "cta");
  const defaultMotion = theme.tier === "2.0" || theme.tier === "3.0" ? "rise" : "none";
  return <>{page.sections.filter(s=>!s.hidden).map((section, index) => (
      <SectionFrame key={section.id} palette={section.palette} first={index === 0}
        effects={{ ...theme.tokens.effects, ...section.effects, motion: section.effects?.motion ?? theme.tokens.effects?.motion ?? defaultMotion }}>
      <SiteSectionBlock
        site={site}
        section={section.type === "gallery" && !section.items?.length && page.seo?.galleryAlts
          ? { ...section, items: site.business.images.map(image => ({
            ...image, alt: page.seo?.galleryAlts?.[`${section.id}:${image.id}`] ?? image.alt,
          })) } : section}
        theme={theme}
        basePath={basePath}
        priority={pageSlug === "home" && index === 0}
        pageSlug={pageSlug}
      />
      </SectionFrame>
    ))}
    {cta.enabled && !hasOwnCta && <SectionFrame first={false} effects={{ ...theme.tokens.effects }}>
      <CtaSection
        site={site}
        theme={theme}
        basePath={basePath}
        section={{
          id: "site-cta",
          type: "cta",
          eyebrow: cta.eyebrow,
          title: cta.title,
          body: cta.body ? [cta.body] : undefined,
          primaryLabel: cta.primaryLabel,
          primaryHref: cta.primaryHref,
          secondaryLabel: cta.secondaryLabel,
          secondaryHref: cta.secondaryHref,
        }}
      />
    </SectionFrame>}
    {page.seo?.showAnswer && page.seo.answer?.trim() && <section className="t-shell t-answer">
      <h2 className="t-display">{page.seo.answerHeading || `About ${site.business.name}`}</h2>
      <p>{page.seo.answer}</p>
      {page.seo.sourceUrl && <a href={page.seo.sourceUrl}>{page.seo.sourceTitle || "Source"} ↗</a>}
    </section>}
    <SiteForms key={page.slug} settings={site.forms ?? defaultForms} slug={site.slug} page={page.slug} preview={site.status !== "published" || site.isDemo} />
  </>;
}

export function SiteUtilityBar({ site, basePath }: { site: Site; basePath: string }) {
  const business = site.business;
  return (
    <nav className="t-mobile-actions" aria-label="Quick actions">
      <TrackedLink
        href={hrefForSite(business.contact.reservationUrl, basePath)}
        event={business.acceptsReservations ? "reservation_click" : "contact_click"}
        eventParams={{ location_name: business.name, placement: "tenant_mobile_sticky" }}
        className="t-mobile-action t-mobile-action--primary"
      >
        <Calendar size={18} />
        <span>{business.contact.reservationLabel.split(" ")[0]}</span>
      </TrackedLink>
      <TrackedLink
        href={business.contact.googleMapsUrl}
        event="directions_click"
        eventParams={{ location_name: business.name, placement: "tenant_mobile_sticky" }}
        className="t-mobile-action"
      >
        <MapPin size={18} />
        <span>{site.labels?.mobileDirections ?? defaultLabels.mobileDirections}</span>
      </TrackedLink>
      <TrackedLink event="call_click" eventParams={{ location_name: business.name }}
        href={`tel:${business.contact.phone.replace(/\s+/g, "")}`}
        className="t-mobile-action"
      >
        <Phone size={18} />
        <span>{site.labels?.call ?? defaultLabels.call}</span>
      </TrackedLink>
    </nav>
  );
}
