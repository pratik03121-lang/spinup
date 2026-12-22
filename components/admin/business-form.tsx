"use client";

import { useActionState, useState } from "react";
import { businessKinds, industryFor, kindKeys } from "@/lib/sites/industry";
import { saveBusinessAction, type ActionState } from "@/app/admin/actions";
import {
  AdminField,
  FormStatus,
  GalleryField,
  ImageSelect,
  LinesField,
  SubmitButton,
} from "@/components/admin/fields";
import type { MediaItem } from "@/lib/sites/store";
import type {
  SiteBusiness,
  SiteImage,
} from "@/lib/sites/types";
import type {
  DayOfWeek,
  Faq,
  MenuItem,
  MenuSection,
  OpeningDay,
  OpeningPeriod,
  ReviewLink,
  SocialProfile,
  SpecialHour,
} from "@/lib/types";

const initial: ActionState = { ok: false };

const DAY_ORDER: DayOfWeek[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

function clone<T>(value: T): T {
  return structuredClone(value);
}

export function BusinessForm({
  siteId,
  business: initialBusiness,
  media,
}: {
  siteId: string;
  business: SiteBusiness;
  media: MediaItem[];
}) {
  const [state, action] = useActionState(saveBusinessAction, initial);
  const [business, setBusiness] = useState<SiteBusiness>(() => clone(initialBusiness));
  const [cuisine, setCuisine] = useState(initialBusiness.cuisine.join(", "));
  const [areas, setAreas] = useState(initialBusiness.serviceAreas?.join(", ") ?? "");
  const profile = industryFor(business.schemaType);
  const quotes = business.testimonials ?? [];

  function update(patch: Partial<SiteBusiness>) {
    setBusiness((current) => ({ ...current, ...patch }));
  }

  function updateAddress(patch: Partial<SiteBusiness["address"]>) {
    setBusiness((current) => ({
      ...current,
      address: { ...current.address, ...patch },
    }));
  }

  function updateContact(patch: Partial<SiteBusiness["contact"]>) {
    setBusiness((current) => ({
      ...current,
      contact: { ...current.contact, ...patch },
    }));
  }

  function updateHours(patch: Partial<SiteBusiness["hours"]>) {
    setBusiness((current) => ({
      ...current,
      hours: { ...current.hours, ...patch },
    }));
  }

  function updateDay(index: number, patch: Partial<OpeningDay>) {
    updateHours({
      days: business.hours.days.map((day, position) =>
        position === index ? { ...day, ...patch } : day,
      ),
    });
  }

  function updatePeriod(dayIndex: number, periodIndex: number, patch: Partial<OpeningPeriod>) {
    const day = business.hours.days[dayIndex];
    updateDay(dayIndex, {
      periods: day.periods.map((period, position) =>
        position === periodIndex ? { ...period, ...patch } : period,
      ),
    });
  }

  function addPeriod(dayIndex: number) {
    const day = business.hours.days[dayIndex];
    updateDay(dayIndex, {
      closed: false,
      periods: [...day.periods, { opens: "17:00", closes: "23:00" }],
    });
  }

  function removePeriod(dayIndex: number, periodIndex: number) {
    const day = business.hours.days[dayIndex];
    updateDay(dayIndex, {
      periods: day.periods.filter((_, position) => position !== periodIndex),
    });
  }

  function updateSpecial(index: number, patch: Partial<SpecialHour>) {
    updateHours({
      specialHours: business.hours.specialHours.map((entry, position) =>
        position === index ? { ...entry, ...patch } : entry,
      ),
    });
  }

  function updateMenuSection(index: number, patch: Partial<MenuSection>) {
    update({
      menu: {
        ...business.menu,
        sections: business.menu.sections.map((section, position) =>
          position === index ? { ...section, ...patch } : section,
        ),
      },
    });
  }

  function updateMenuItem(sectionIndex: number, itemIndex: number, patch: Partial<MenuItem>) {
    const section = business.menu.sections[sectionIndex];
    updateMenuSection(sectionIndex, {
      items: section.items.map((item, position) =>
        position === itemIndex ? { ...item, ...patch } : item,
      ),
    });
  }

  function moveSection(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= business.menu.sections.length) return;
    const sections = [...business.menu.sections];
    [sections[index], sections[target]] = [sections[target], sections[index]];
    update({ menu: { ...business.menu, sections } });
  }

  function updateFaq(index: number, patch: Partial<Faq>) {
    update({ faqs: business.faqs.map((faq, position) => (position === index ? { ...faq, ...patch } : faq)) });
  }

  function updateSocial(index: number, patch: Partial<SocialProfile>) {
    update({ socials: business.socials.map((item, position) => (position === index ? { ...item, ...patch } : item)) });
  }

  function updateReview(index: number, patch: Partial<ReviewLink>) {
    update({ reviews: business.reviews.map((item, position) => (position === index ? { ...item, ...patch } : item)) });
  }

  const temporaryOpen = business.hours.temporaryClosure !== null;

  return (
    <form action={action} className="admin-form">
      <input type="hidden" name="siteId" value={siteId} />
      <input type="hidden" name="business" value={JSON.stringify(business)} />

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Business identity</h2>
          <p>The name, category and short description used in metadata and structured data.</p>
        </div>
        <div className="admin-form__grid">
          <AdminField label="Business name">
            <input className="admin-input" value={business.name} onChange={(event) => update({ name: event.target.value })} />
          </AdminField>
          <AdminField label="Legal name">
            <input className="admin-input" value={business.legalName} onChange={(event) => update({ legalName: event.target.value })} />
          </AdminField>
          <AdminField label="Category">
            <input className="admin-input" value={business.category} onChange={(event) => update({ category: event.target.value })} />
          </AdminField>
          <AdminField label="Schema.org type">
            <select
              className="admin-input"
              value={business.schemaType}
              onChange={(event) => update({ schemaType: event.target.value as SiteBusiness["schemaType"] })}
            >
              {kindKeys.map(key => <option key={key} value={key}>{businessKinds[key][1]} · {key}</option>)}
            </select>
          </AdminField>
          <AdminField label="Tagline" wide>
            <input className="admin-input" value={business.tagline} onChange={(event) => update({ tagline: event.target.value })} />
          </AdminField>
          <AdminField label="Short description" hint="Max 200 characters. Used in metadata and hero copy." wide>
            <textarea
              className="admin-input admin-textarea"
              rows={3}
              maxLength={200}
              value={business.shortDescription}
              onChange={(event) => update({ shortDescription: event.target.value })}
            />
          </AdminField>
        </div>
        <LinesField
          label="Long description"
          value={business.description}
          onChange={(description) => update({ description })}
          rows={4}
        />
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Address &amp; location</h2>
        </div>
        <div className="admin-form__grid">
          <AdminField label="Street address">
            <input className="admin-input" value={business.address.street} onChange={(event) => updateAddress({ street: event.target.value })} />
          </AdminField>
          <AdminField label="Neighbourhood">
            <input className="admin-input" value={business.address.neighbourhood} onChange={(event) => updateAddress({ neighbourhood: event.target.value })} />
          </AdminField>
          <AdminField label="City">
            <input className="admin-input" value={business.address.city} onChange={(event) => updateAddress({ city: event.target.value })} />
          </AdminField>
          <AdminField label="Region / state">
            <input className="admin-input" value={business.address.region} onChange={(event) => updateAddress({ region: event.target.value })} />
          </AdminField>
          <AdminField label="Postal code">
            <input className="admin-input" value={business.address.postalCode} onChange={(event) => updateAddress({ postalCode: event.target.value })} />
          </AdminField>
          <AdminField label="Country">
            <input className="admin-input" value={business.address.country} onChange={(event) => updateAddress({ country: event.target.value })} />
          </AdminField>
          <AdminField label="Service areas" hint="Verified cities or neighborhoods served, separated by commas. Shown with the address and in structured data." wide>
            <input className="admin-input" value={areas} onChange={e => {
              setAreas(e.target.value);
              update({ serviceAreas: [...new Set(e.target.value.split(",").map(v => v.trim()).filter(Boolean))] });
            }} />
          </AdminField>
          <AdminField label="Nearby landmarks" wide>
            <input className="admin-input" value={business.landmarks ?? ""} onChange={e => update({ landmarks: e.target.value })} />
          </AdminField>
          <AdminField label="Transit & parking" wide>
            <input className="admin-input" value={business.transport ?? ""} onChange={e => update({ transport: e.target.value })} />
          </AdminField>
          <AdminField label="Latitude">
            <input
              className="admin-input"
              type="number"
              step="any"
              value={business.geo.latitude}
              onChange={(event) => update({ geo: { ...business.geo, latitude: Number(event.target.value) } })}
            />
          </AdminField>
          <AdminField label="Longitude">
            <input
              className="admin-input"
              type="number"
              step="any"
              value={business.geo.longitude}
              onChange={(event) => update({ geo: { ...business.geo, longitude: Number(event.target.value) } })}
            />
          </AdminField>
        </div>
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Contact &amp; booking</h2>
        </div>
        <div className="admin-form__grid">
          <AdminField label="Phone (dialable)">
            <input className="admin-input" value={business.contact.phone} onChange={(event) => updateContact({ phone: event.target.value })} />
          </AdminField>
          <AdminField label="Phone (display)">
            <input className="admin-input" value={business.contact.phoneDisplay} onChange={(event) => updateContact({ phoneDisplay: event.target.value })} />
          </AdminField>
          <AdminField label="Email">
            <input className="admin-input" type="email" value={business.contact.email} onChange={(event) => updateContact({ email: event.target.value })} />
          </AdminField>
          <AdminField label="Website URL">
            <input className="admin-input" type="url" value={business.contact.websiteUrl} onChange={(event) => updateContact({ websiteUrl: event.target.value })} />
          </AdminField>
          <AdminField label="Booking or contact URL">
            <input className="admin-input" value={business.contact.reservationUrl} onChange={(event) => updateContact({ reservationUrl: event.target.value })} />
          </AdminField>
          <AdminField label="Booking or contact button label">
            <input className="admin-input" value={business.contact.reservationLabel} onChange={(event) => updateContact({ reservationLabel: event.target.value })} />
          </AdminField>
          <button type="button" className="admin-button" disabled={!business.geo.latitude && !business.geo.longitude}
            onClick={() => {
              const pin = `${business.geo.latitude},${business.geo.longitude}`;
              updateContact({ googleMapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${pin}`, appleMapsUrl: `https://maps.apple.com/?daddr=${pin}` });
            }}>Set both directions links from coordinates</button>
          <AdminField label="Google Maps URL">
            <input className="admin-input" type="url" value={business.contact.googleMapsUrl} onChange={(event) => updateContact({ googleMapsUrl: event.target.value })} />
          </AdminField>
          <AdminField label="Apple Maps URL">
            <input className="admin-input" type="url" value={business.contact.appleMapsUrl} onChange={(event) => updateContact({ appleMapsUrl: event.target.value })} />
          </AdminField>
        </div>
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Opening hours</h2>
          <p>Times use 24-hour notation. A closed day cannot have periods.</p>
        </div>
        <div className="admin-form__grid">
          <AdminField label="Timezone">
            <input className="admin-input" value={business.hours.timezone} onChange={(event) => updateHours({ timezone: event.target.value })} />
          </AdminField>
          <AdminField label="Hours note" wide>
            <input className="admin-input" value={business.hours.note} onChange={(event) => updateHours({ note: event.target.value })} />
          </AdminField>
        </div>

        <div className="admin-hours">
          {DAY_ORDER.map((dayName, index) => {
            const day = business.hours.days.find((entry) => entry.day === dayName) ?? {
              day: dayName,
              closed: true,
              periods: [],
            };
            const actualIndex = business.hours.days.findIndex((entry) => entry.day === dayName);
            const targetIndex = actualIndex === -1 ? index : actualIndex;
            return (
              <div className="admin-hours__row" key={dayName}>
                <span className="admin-hours__day">{dayName}</span>
                <label className="admin-check">
                  <input
                    type="checkbox"
                    checked={day.closed}
                    onChange={(event) => {
                      const closed = event.target.checked;
                      updateDay(targetIndex, {
                        closed,
                        periods: closed ? [] : day.periods.length > 0 ? day.periods : [{ opens: "17:00", closes: "23:00" }],
                      });
                    }}
                  />
                  Closed
                </label>
                <div className="admin-hours__periods">
                  {day.periods.map((period, periodIndex) => (
                    <div className="admin-hours__period" key={periodIndex}>
                      <input
                        className="admin-input"
                        type="time"
                        value={period.opens}
                        onChange={(event) => updatePeriod(targetIndex, periodIndex, { opens: event.target.value })}
                        aria-label={`${dayName} opening time`}
                      />
                      <span>to</span>
                      <input
                        className="admin-input"
                        type="time"
                        value={period.closes}
                        onChange={(event) => updatePeriod(targetIndex, periodIndex, { closes: event.target.value })}
                        aria-label={`${dayName} closing time`}
                      />
                      <button type="button" className="admin-icon-button" onClick={() => removePeriod(targetIndex, periodIndex)} aria-label="Remove period">
                        ×
                      </button>
                    </div>
                  ))}
                </div>
                <button type="button" className="admin-button admin-button--small" onClick={() => addPeriod(targetIndex)}>
                  Add period
                </button>
              </div>
            );
          })}
        </div>

        <div className="admin-form__subhead">
          <h3>Special hours</h3>
          <button
            type="button"
            className="admin-button admin-button--small"
            onClick={() =>
              updateHours({
                specialHours: [
                  ...business.hours.specialHours,
                  { date: new Date().toISOString().slice(0, 10), closed: true, periods: [], note: "" },
                ],
              })
            }
          >
            Add special date
          </button>
        </div>
        {business.hours.specialHours.length === 0 ? (
          <p className="admin-empty">No special dates.</p>
        ) : (
          business.hours.specialHours.map((entry, index) => (
            <div className="admin-special-row" key={index}>
              <input
                className="admin-input"
                type="date"
                value={entry.date}
                onChange={(event) => updateSpecial(index, { date: event.target.value })}
                aria-label="Special date"
              />
              <label className="admin-check">
                <input
                  type="checkbox"
                  checked={entry.closed}
                  onChange={(event) =>
                    updateSpecial(index, {
                      closed: event.target.checked,
                      periods: event.target.checked ? [] : entry.periods.length ? entry.periods : [{ opens: "17:00", closes: "23:00" }],
                    })
                  }
                />
                Closed
              </label>
              {!entry.closed && (
                <div className="admin-hours__period">
                  <input
                    className="admin-input"
                    type="time"
                    value={entry.periods[0]?.opens ?? "17:00"}
                    onChange={(event) =>
                      updateSpecial(index, { periods: [{ opens: event.target.value, closes: entry.periods[0]?.closes ?? "23:00" }] })
                    }
                    aria-label="Special opening time"
                  />
                  <span>to</span>
                  <input
                    className="admin-input"
                    type="time"
                    value={entry.periods[0]?.closes ?? "23:00"}
                    onChange={(event) =>
                      updateSpecial(index, { periods: [{ opens: entry.periods[0]?.opens ?? "17:00", closes: event.target.value }] })
                    }
                    aria-label="Special closing time"
                  />
                </div>
              )}
              <input
                className="admin-input"
                value={entry.note}
                onChange={(event) => updateSpecial(index, { note: event.target.value })}
                placeholder="Note"
                aria-label="Special hours note"
              />
              <button
                type="button"
                className="admin-icon-button admin-icon-button--danger"
                onClick={() =>
                  updateHours({ specialHours: business.hours.specialHours.filter((_, position) => position !== index) })
                }
                aria-label="Remove special date"
              >
                ×
              </button>
            </div>
          ))
        )}

        <div className="admin-form__subhead">
          <h3>Temporary closure</h3>
          <label className="admin-check">
            <input
              type="checkbox"
              checked={temporaryOpen}
              onChange={(event) =>
                updateHours({
                  temporaryClosure: event.target.checked
                    ? {
                        start: new Date().toISOString().slice(0, 10),
                        end: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
                        reason: "Closed temporarily",
                      }
                    : null,
                })
              }
            />
            Show a temporary closure notice
          </label>
        </div>
        {business.hours.temporaryClosure && (
          <div className="admin-form__grid">
            <AdminField label="From">
              <input
                className="admin-input"
                type="date"
                value={business.hours.temporaryClosure.start}
                onChange={(event) =>
                  updateHours({ temporaryClosure: { ...business.hours.temporaryClosure!, start: event.target.value } })
                }
              />
            </AdminField>
            <AdminField label="To">
              <input
                className="admin-input"
                type="date"
                value={business.hours.temporaryClosure.end}
                onChange={(event) =>
                  updateHours({ temporaryClosure: { ...business.hours.temporaryClosure!, end: event.target.value } })
                }
              />
            </AdminField>
            <AdminField label="Reason" wide>
              <input
                className="admin-input"
                value={business.hours.temporaryClosure.reason}
                onChange={(event) =>
                  updateHours({ temporaryClosure: { ...business.hours.temporaryClosure!, reason: event.target.value } })
                }
              />
            </AdminField>
          </div>
        )}
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>{profile.catalog}</h2>
          <p>These groups and items appear in every catalog section.</p>
        </div>
        <AdminField label={`${profile.catalog} URL`} hint="Optional external destination. Leave empty for the built-in page." wide>
          <input className="admin-input" type="url" value={business.catalogUrl ?? ""} onChange={e => update({ catalogUrl: e.target.value })} />
        </AdminField>
        <AdminField label={`${profile.catalog} introduction`} wide>
          <textarea
            className="admin-input admin-textarea"
            rows={3}
            value={business.menu.intro}
            onChange={(event) => update({ menu: { ...business.menu, intro: event.target.value } })}
          />
        </AdminField>

        {business.menu.sections.map((section, sectionIndex) => (
          <div className="admin-menu-section" key={sectionIndex}>
            <div className="admin-menu-section__head">
              <input
                className="admin-input"
                value={section.title}
                onChange={(event) => updateMenuSection(sectionIndex, { title: event.target.value })}
                placeholder="Section title"
                aria-label="Group title"
              />
              <div className="admin-row-actions">
                <button type="button" className="admin-icon-button" onClick={() => moveSection(sectionIndex, -1)} aria-label="Move section up">↑</button>
                <button type="button" className="admin-icon-button" onClick={() => moveSection(sectionIndex, 1)} aria-label="Move section down">↓</button>
                <button
                  type="button"
                  className="admin-icon-button admin-icon-button--danger"
                  onClick={() => update({ menu: { ...business.menu, sections: business.menu.sections.filter((_, position) => position !== sectionIndex) } })}
                  aria-label="Remove section"
                >
                  ×
                </button>
              </div>
            </div>
            <input
              className="admin-input"
              value={section.description}
              onChange={(event) => updateMenuSection(sectionIndex, { description: event.target.value })}
              placeholder="Section description"
              aria-label="Group description"
            />
            {section.items.map((item, itemIndex) => (
              <div className="admin-menu-item" key={itemIndex}>
                <details style={{ gridColumn: "1 / -1" }}>
                  <summary>Photo, alt text &amp; item link</summary>
                  <ImageSelect media={media} label="Item photo" value={item.image ?? ""}
                    onChange={image => updateMenuItem(sectionIndex, itemIndex, { image, imageAlt: "" })} />
                  <AdminField label="Photo alt text">
                    <input className="admin-input" maxLength={300} value={item.imageAlt ?? ""} required={!!item.image}
                      onChange={e => updateMenuItem(sectionIndex, itemIndex, { imageAlt: e.target.value })} />
                  </AdminField>
                  <AdminField label="Item or booking URL">
                    <input type="url" className="admin-input" value={item.url ?? ""}
                      onChange={e => updateMenuItem(sectionIndex, itemIndex, { url: e.target.value })} />
                  </AdminField>
                </details>
                <input
                  className="admin-input"
                  value={item.name}
                  onChange={(event) => updateMenuItem(sectionIndex, itemIndex, { name: event.target.value })}
                  placeholder="Item name"
                  aria-label="Item name"
                />
                <input
                  className="admin-input"
                  value={item.price ?? ""}
                  onChange={(event) => updateMenuItem(sectionIndex, itemIndex, { price: event.target.value })}
                  placeholder="Price"
                  aria-label="Item price"
                />
                <input
                  className="admin-input"
                  value={item.description}
                  onChange={(event) => updateMenuItem(sectionIndex, itemIndex, { description: event.target.value })}
                  placeholder="Description"
                  aria-label="Item description"
                />
                <input
                  className="admin-input"
                  value={item.dietary.join(",")}
                  onChange={(event) => updateMenuItem(sectionIndex, itemIndex, { dietary: event.target.value.split(",") })}
                  onBlur={() => updateMenuItem(sectionIndex, itemIndex, { dietary: item.dietary.map(entry => entry.trim()).filter(Boolean) })}
                  placeholder={profile.food ? "V, GF" : "Features, options"}
                  aria-label={profile.food ? "Dietary tags" : "Features"}
                />
                <label className="admin-check">
                  <input
                    type="checkbox"
                    checked={item.signature}
                    onChange={(event) => updateMenuItem(sectionIndex, itemIndex, { signature: event.target.checked })}
                  />
                  {profile.food ? "Signature" : "Featured"}
                </label>
                <button
                  type="button"
                  className="admin-icon-button admin-icon-button--danger"
                  onClick={() =>
                    updateMenuSection(sectionIndex, {
                      items: section.items.filter((_, position) => position !== itemIndex),
                    })
                  }
                  aria-label="Remove item"
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              className="admin-button admin-button--small"
              onClick={() =>
                updateMenuSection(sectionIndex, {
                  items: [...section.items, { name: "", description: "", price: "", dietary: [], signature: false }],
                })
              }
            >
              Add item
            </button>
          </div>
        ))}
        <button
          type="button"
          className="admin-button"
          onClick={() =>
            update({
              menu: {
                ...business.menu,
                sections: [...business.menu.sections, { title: "New section", description: "", items: [] }],
              },
            })
          }
        >
          Add group
        </button>
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Photography</h2>
          <p>Images feed the hero, gallery sections, social previews and structured data.</p>
        </div>
        <div className="admin-form__grid">
          <AdminField label="Primary image path">
            <input
              className="admin-input"
              value={business.primaryImage}
              onChange={(event) => update({ primaryImage: event.target.value })}
            />
          </AdminField>
          <AdminField label="Primary image alt text" wide>
            <input
              className="admin-input"
              value={business.primaryImageAlt}
              onChange={(event) => update({ primaryImageAlt: event.target.value })}
            />
          </AdminField>
        </div>
        <GalleryField
          value={business.images}
          onChange={(images: SiteImage[]) => update({ images })}
          media={media}
        />
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>FAQs</h2>
          <p>Questions feed both the page accordion and FAQPage structured data.</p>
          <button
            type="button"
            className="admin-button admin-button--small"
            onClick={() => update({ faqs: [...business.faqs, { question: "New question", answer: "New answer" }] })}
          >
            Add FAQ
          </button>
        </div>
        {business.faqs.map((faq, index) => (
          <div className="admin-faq-row" key={index}>
            <input
              className="admin-input"
              value={faq.question}
              onChange={(event) => updateFaq(index, { question: event.target.value })}
              placeholder="Question"
              aria-label="FAQ question"
            />
            <textarea
              className="admin-input admin-textarea"
              rows={2}
              value={faq.answer}
              onChange={(event) => updateFaq(index, { answer: event.target.value })}
              placeholder="Answer"
              aria-label="FAQ answer"
            />
            <button
              type="button"
              className="admin-icon-button admin-icon-button--danger"
              onClick={() => update({ faqs: business.faqs.filter((_, position) => position !== index) })}
              aria-label="Remove FAQ"
            >
              ×
            </button>
          </div>
        ))}
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Social profiles &amp; review links</h2>
          <p>Only link profiles the client controls. Never invent ratings or testimonials.</p>
        </div>
        <div className="admin-form__subhead">
          <h3>Social profiles</h3>
          <button
            type="button"
            className="admin-button admin-button--small"
            onClick={() => update({ socials: [...business.socials, { platform: "Instagram", url: "https://", handle: "@" }] })}
          >
            Add social profile
          </button>
        </div>
        {business.socials.map((profile, index) => (
          <div className="admin-repeater-row" key={index}>
            <input className="admin-input" value={profile.platform} onChange={(event) => updateSocial(index, { platform: event.target.value })} placeholder="Platform" aria-label="Social platform" />
            <input className="admin-input" value={profile.handle} onChange={(event) => updateSocial(index, { handle: event.target.value })} placeholder="@handle" aria-label="Social handle" />
            <input className="admin-input" value={profile.url} onChange={(event) => updateSocial(index, { url: event.target.value })} placeholder="https://" aria-label="Social URL" />
            <button type="button" className="admin-icon-button admin-icon-button--danger" onClick={() => update({ socials: business.socials.filter((_, position) => position !== index) })} aria-label="Remove social profile">×</button>
          </div>
        ))}

        <div className="admin-form__subhead">
          <h3>Review platform links</h3>
          <button
            type="button"
            className="admin-button admin-button--small"
            onClick={() => update({ reviews: [...business.reviews, { platform: "Google", url: "https://www.google.com/maps", label: "Read reviews on Google" }] })}
          >
            Add review link
          </button>
        </div>
        {quotes.map((quote, index) => <div key={index} className="admin-form__grid">
          {(["quote", "author", "source"] as const).map(key => <AdminField key={key} label={key === "source" ? "Original review URL" : key === "quote" ? "Approved testimonial" : "Reviewer"}>
            <input className="admin-input" required type={key === "source" ? "url" : "text"} value={quote[key]}
              onChange={e => update({ testimonials: quotes.map((q, i) => index === i ? { ...q, [key]: e.target.value } : q) })} />
          </AdminField>)}
          <button type="button" className="admin-button" onClick={() => update({ testimonials: quotes.filter((_, i) => i !== index) })}>Remove testimonial</button>
        </div>)}
        <button type="button" className="admin-button" onClick={() => update({ testimonials: [...quotes, { quote: "", author: "", source: "" }] })}>Add verified testimonial</button>
        {business.reviews.map((review, index) => (
          <div className="admin-repeater-row" key={index}>
            <input className="admin-input" value={review.platform} onChange={(event) => updateReview(index, { platform: event.target.value })} placeholder="Platform" aria-label="Review platform" />
            <input className="admin-input" value={review.label} onChange={(event) => updateReview(index, { label: event.target.value })} placeholder="Link label" aria-label="Review link label" />
            <input className="admin-input" value={review.url} onChange={(event) => updateReview(index, { url: event.target.value })} placeholder="https://" aria-label="Review URL" />
            <button type="button" className="admin-icon-button admin-icon-button--danger" onClick={() => update({ reviews: business.reviews.filter((_, position) => position !== index) })} aria-label="Remove review link">×</button>
          </div>
        ))}
      </section>

      <section className="admin-form__section">
        <div className="admin-form__head">
          <h2>Details</h2>
        </div>
        <div className="admin-form__grid">
          {profile.food && <AdminField label="Cuisine" hint="Comma separated.">
            <input
              className="admin-input"
              value={cuisine}
              onChange={(event) => {
                setCuisine(event.target.value);
                update({ cuisine: event.target.value.split(",").map((entry) => entry.trim()).filter(Boolean) });
              }}
            />
          </AdminField>}
          <AdminField label="Price range">
            <input className="admin-input" value={business.priceRange} onChange={(event) => update({ priceRange: event.target.value })} placeholder="$$" />
          </AdminField>
          {profile.food && <label className="admin-check admin-check--boxed">
            <input
              type="checkbox"
              checked={business.acceptsReservations}
              onChange={(event) => update({ acceptsReservations: event.target.checked })}
            />
            Accepts reservations
          </label>}
          <label className="admin-check admin-check--boxed">
            <input type="checkbox" checked={business.verified ?? true} onChange={e => update({ verified: e.target.checked })} />
            I verified the address, coordinates, directions, contacts, photos and hours for publication.
          </label>
        </div>
      </section>

      <div className="admin-form__footer">
        <FormStatus state={state} />
        <SubmitButton>Save business details</SubmitButton>
      </div>
    </form>
  );
}
