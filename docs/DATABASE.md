# Database reference

## 1. Overview

The location database is a single JSON document at `data/locations.json`. It is the only source of business facts for the site. It is validated by `lib/schema.ts` at module load, during `npm run validate:data`, and during onboarding.

> Client sites created in the admin panel live in separate documents: `data/sites.json` and `data/themes.json`. Their schema is in `lib/sites/schema.ts` and is described in [ADMIN.md](ADMIN.md) and [MULTI-SITE.md](MULTI-SITE.md). This document covers the platform directory records only.

```json
{
  "schema_version": "1.0",
  "updated_at": "2026-12-11",
  "locations": []
}
```

| Top-level field | Type | Rule |
| --- | --- | --- |
| `schema_version` | string | Must be exactly `"1.0"` |
| `updated_at` | string | `YYYY-MM-DD`; drives platform sitemap dates |
| `locations` | array | At least one record |

Every record is validated independently, then the database is checked for duplicate `business_id` and duplicate `seo.canonical_path`.

**Field naming:** the persisted document is `snake_case`; `lib/locations.ts` maps it to `camelCase` domain objects. Only edit the JSON document.

---

## 2. Identity and classification

| Field | Type | Required | Rules / notes |
| --- | --- | --- | --- |
| `business_id` | string | yes | Stable internal ID, e.g. `biz_green_room_wynwood`. Unique. Never reuse or change after launch. |
| `business_name` | string | yes | Display name. |
| `legal_name` | string | yes | Registered entity for JSON-LD `legalName`. |
| `business_category` | string | yes | Human label, e.g. “Cocktail Bar & Restaurant”. |
| `schema_type` | enum | yes | `Restaurant`, `BarOrPub`, `CafeOrCoffeeShop`, `LocalBusiness`. Drives JSON-LD `@type`. |
| `tagline` | string | yes | Short editorial line used in headers, cards and JSON-LD `slogan`. |
| `short_description` | string | yes | 40–160 characters. Used in JSON-LD `description` and summaries. |
| `description` | string[] | yes | At least 2 paragraphs, each at least 40 characters. Long-form story. |
| `concept` | string | yes | At least 20 characters. “The room” section introduction. |
| `atmosphere` | string | yes | At least 20 characters. |
| `experience` | string | yes | At least 20 characters. |
| `unique_details` | string[] | yes | At least 2 concrete, verifiable differentiators. |
| `established_year` | integer | yes | 1800–2100. JSON-LD `foundingDate`. |
| `status` | enum | yes | `published` or `draft`. |
| `featured` | boolean | yes | Promotes the venue on the homepage and in related-venue ordering. |
| `last_verified_at` | string | yes | `YYYY-MM-DD`. Displayed as “Information verified Month Year”; drives the venue sitemap date. |

**Publishing rule:** only `published` records generate pages, appear in the directory and enter the sitemap. Drafts are excluded at the repository layer. A featured draft is ignored and flagged by the validator.

`featured` also decides the homepage collage and ordering; if no published record is featured, the homepage falls back to the first published record.

---

## 3. Address and coordinates

| Field | Type | Required | Rules / notes |
| --- | --- | --- | --- |
| `street_address` | string | yes | Street and number only. |
| `neighbourhood` | string | yes | Display name, e.g. `Wynwood`. |
| `neighbourhood_slug` | string | yes | Lowercase kebab-case, `^[a-z0-9]+(?:-[a-z0-9]+)*$`. Appears in the URL. |
| `city` | string | yes | Display name, e.g. `Miami`. |
| `city_slug` | string | yes | Lowercase kebab-case. Appears in the URL. |
| `state_region` | string | yes | Display name, e.g. `Florida`. |
| `state_region_code` | string | yes | 2–3 characters, e.g. `FL`. |
| `postal_code` | string | yes | At least 3 characters. |
| `country` | string | yes | Display name, e.g. `United States`. |
| `country_code` | string | yes | Exactly 2 letters, ISO 3166-1 alpha-2. |
| `latitude` | number | yes | −90 to 90. Must match the actual door/map pin. |
| `longitude` | number | yes | −180 to 180. |

Coordinates drive:

- the embedded Google Map (`https://www.google.com/maps?q={lat},{lng}&z=16&output=embed`);
- the `geo` JSON-LD node;
- the default Google and Apple Maps links (which you should still provide explicitly).

---

## 4. Contact and conversion links

| Field | Type | Required | Rules / notes |
| --- | --- | --- | --- |
| `telephone` | string | yes | E.164, e.g. `+13055550142`. Used in `tel:` links and JSON-LD. |
| `telephone_display` | string | yes | Human format, e.g. `(305) 555-0142`. |
| `email` | string | yes | Valid email. Displayed and used in `mailto:`. |
| `website_url` | string | yes | Absolute `https://` URL. |
| `reservation_url` | string | yes | `https://`, `mailto:` or root-relative `/` path. Booking, ordering or contact route. |
| `reservation_label` | string | yes | Action label, e.g. “Reserve a table”, “Order ahead”, “Book a table”. The first word is used in the mobile sticky bar. |
| `accepts_reservations` | boolean | yes | Maps to JSON-LD `acceptsReservations`. Set `false` for walk-in cafés that only offer ordering. |
| `menu_url` | string | yes | `https://`, `mailto:` or root-relative path. Use `#menu` to link the on-page menu or an external PDF/ordering page. |
| `google_maps_url` | string | yes | Absolute Google Maps URL. Use the official Maps URL with the verified place where possible. |
| `apple_maps_url` | string | yes | Absolute Apple Maps URL. |
| `google_place_id` | string \| null | yes (may be null) | Verified Place ID. Recommended for accurate Maps links. `null` is allowed and reported as a note. |
| `timezone` | string | yes | IANA zone, e.g. `America/New_York`. Required for correct open/closed logic. |

**Demo contacts** use `.example` reserved domains. Replace them before launch. The validator reports each remaining `.example` value.

---

## 5. Venue facts

| Field | Type | Required | Rules / notes |
| --- | --- | --- | --- |
| `price_range` | string | yes | e.g. `$$`, `$$$`. Displayed and used in JSON-LD `priceRange`. |
| `cuisine` | string[] | yes | At least one. JSON-LD `servesCuisine`; joined with `·` in the UI. |
| `dietary_notes` | string[] | yes | At least one. Free-form legend and allergy statement. |
| `slug` | string | yes | Lowercase kebab-case. Final URL segment. |
| `neighbourhood_intro` | string | yes | At least 40 characters. Local context for the “Find us” section. |

The route is derived as:

```
/locations/{city_slug}/{neighbourhood_slug}/{slug}
```

`seo.canonical_path` must match exactly.

---

## 6. Opening hours

### 6.1 Weekly schedule

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `opening_hours_note` | string | yes | Kitchen/last-seating note shown with the schedule. |
| `opening_hours` | array | yes | Exactly 7 entries, one per day, no duplicates. |

Each day:

```json
{ "day": "Friday", "closed": false, "periods": [{ "opens": "17:00", "closes": "02:00" }] }
```

| Field | Type | Rules |
| --- | --- | --- |
| `day` | enum | Monday…Sunday. |
| `closed` | boolean | If `true`, `periods` must be empty. |
| `periods` | array | One or more `{ opens, closes }` for open days. |
| `opens` / `closes` | string | 24-hour `HH:MM`. |

- Use `00:00` for midnight.
- A `closes` time earlier than or equal to `opens` is treated as overnight (e.g. 17:00–02:00).
- Split service is supported with multiple periods (e.g. 12:00–15:00 and 17:00–22:00).

### 6.2 Special hours

```json
{ "date": "2026-12-31", "closed": false, "periods": [{ "opens": "18:00", "closes": "01:00" }], "note": "New Year's Eve — ticketed dinner and late bar" }
```

| Field | Type | Rules |
| --- | --- | --- |
| `date` | string | `YYYY-MM-DD`. No duplicate dates in a record. |
| `closed` | boolean | Closed dates must have no periods. |
| `periods` | array | Required for open special dates. |
| `note` | string | Required, non-empty; shown in the UI. |

Special hours override the weekly schedule for that calendar date. Upcoming entries are shown in the hours table.

### 6.3 Temporary closure

```json
{ "start": "2027-01-10", "end": "2027-01-20", "reason": "Annual refurbishment" }
```

`temporary_closure` is either `null` or an object with `start`, `end` and `reason`. `end` must not be before `start`. While active, the status badge reads “Temporarily closed” and next-opening calculations skip the closure window.

---

## 7. Images

Each record needs at least one gallery image. The primary and OG images must both be members of the gallery array.

```json
{
  "image_id": "img_gr_hero",
  "src": "/images/the-green-room-hero.webp",
  "alt": "Warmly lit dining room at The Green Room with wooden tables, plants and a long bar",
  "caption": "The main room at dusk",
  "category": "interior",
  "credit": "Unsplash demonstration photography"
}
```

| Field | Type | Rules / notes |
| --- | --- | --- |
| `image_id` | string | Unique within the record. Stable. |
| `src` | string | Must start with `/images/` and exist in `public/images/`. WebP recommended. |
| `alt` | string | At least 10 characters. Describe the scene, not “image”. |
| `caption` | string | Short visible caption. |
| `category` | enum | `exterior`, `interior`, `food`, `drinks`, `atmosphere`, `events`. |
| `credit` | string | Photographer/licence note. Replace demo credits at launch. |

Additional image fields:

| Field | Type | Rules |
| --- | --- | --- |
| `primary_image` | string | Must equal one gallery `src`. Hero image, preloaded. |
| `primary_image_alt` | string | At least 10 characters. |
| `seo.og_image` | string | Must equal one gallery `src`. |

**Asset guidance:** 1600–2400 px long edge, WebP quality ~78–82, descriptive kebab-case filename. Keep each file under ~500 KB where possible. `next/image` negotiates AVIF/WebP and generates responsive sizes at build/request time.

---

## 8. Menu

```json
{
  "intro": "The kitchen and bar share one pantry...",
  "sections": [
    {
      "title": "To start",
      "description": "For the table.",
      "items": [
        {
          "name": "Wood-fired flatbread",
          "description": "Cultured butter, herbs, sea salt.",
          "price": "$14",
          "dietary": ["V"],
          "signature": false
        }
      ]
    }
  ]
}
```

| Field | Type | Rules |
| --- | --- | --- |
| `menu.intro` | string | Required. |
| `menu.sections` | array | At least one section. |
| `section.title` | string | Required. |
| `section.description` | string | Required. |
| `section.items` | array | At least one item. |
| `item.name` | string | Required. |
| `item.description` | string | Required. |
| `item.price` | string | Optional. Include currency symbol. |
| `item.dietary` | string[] | Defaults to `[]`. Short tags consistent with `dietary_notes`. |
| `item.signature` | boolean | Defaults to `false`. Shows a “Signature” tag. |

Menus are display data. Prices should be verified with the venue; the page does not claim real-time POS accuracy.

---

## 9. Reviews and testimonials

```json
"reviews": {
  "links": [
    { "platform": "Google", "url": "https://www.google.com/maps/search/?api=1&query=The+Green+Room+Miami", "label": "Read reviews on Google" }
  ],
  "testimonials": []
}
```

| Field | Type | Rules |
| --- | --- | --- |
| `links[].platform` | string | Platform name. |
| `links[].url` | string | Absolute URL to the venue's verified profile/search. |
| `links[].label` | string | Action label. |
| `testimonials[].quote` | string | Only with documented permission. |
| `testimonials[].author` | string | Attribution. |
| `testimonials[].source` | string | Platform or publication. |
| `testimonials[].source_url` | string \| null | Link to the source. |
| `testimonials[].date` | string \| null | `YYYY-MM-DD`. |
| `testimonials[].verified` | boolean | Whether the source was verified. |

Policy:

- **Never invent quotes, ratings or review counts.**
- The current build emits **no** `Review` or `AggregateRating` structured data, even when testimonials exist. This is deliberate.
- With an empty `testimonials` array, the UI explains that reviews live on third-party platforms and only links out.

---

## 10. FAQs, landmarks and transport

| Field | Type | Rules |
| --- | --- | --- |
| `faqs` | array | At least one `{ question, answer }`. Rendered in the accordion **and** `FAQPage` JSON-LD. Keep answers factual and consistent with hours/address data. |
| `landmarks` | array | `{ name, distance, note }`. At least 2 recommended in practice. |
| `transport` | array | `{ mode, detail }`. Parking, transit, rideshare, walking. |
| `social_profiles` | array | `{ platform, url, handle }`. Absolute URLs; appear in footer and JSON-LD `sameAs`. |

FAQ answers should be written for humans first: 1–3 sentences, no keyword stuffing, no promises the venue cannot keep. `FAQPage` markup must never contain a question that is not visible on the page.

---

## 11. SEO block

```json
"seo": {
  "title": "The Green Room — Cocktail Bar & Restaurant in Wynwood, Miami",
  "description": "A cocktail bar and wood-fired kitchen in a converted Wynwood warehouse...",
  "canonical_path": "/locations/miami/wynwood/the-green-room",
  "og_image": "/images/the-green-room-hero.webp",
  "keywords": ["cocktail bar Wynwood", "restaurant Miami"],
  "robots": "index,follow"
}
```

| Field | Type | Rules |
| --- | --- | --- |
| `title` | string | 20–75 characters. Unique across venues. |
| `description` | string | 100–170 characters. Unique, specific, human. |
| `canonical_path` | string | Must equal the derived path exactly. |
| `og_image` | string | Gallery member under `/images/`. |
| `keywords` | string[] | Optional editorial list; not a ranking mechanism. Defaults to `[]`. |
| `robots` | string | Exactly `index,follow`, `index,nofollow`, `noindex,follow` or `noindex,nofollow`. Published venues should normally be `index,follow`. |

The site also sets `metadataBase`, a title template, Open Graph/Twitter defaults, Google/Bing verification hooks and `WebSite` JSON-LD in `app/layout.tsx`.

---

## 12. Validation layers

| Layer | When | What it catches |
| --- | --- | --- |
| Zod schema | Every build, import and onboarding run | Types, formats, ranges, required fields, cross-field rules |
| Database refinements | Same | Duplicate IDs and canonical paths |
| `npm run validate:data` | Before build/deploy | Image files on disk, placeholder-sized files, canonical mismatch, published+noindex, featured drafts, `.example` links, missing Place IDs, missing testimonials, shared images |
| `npm run build` | CI/release | TypeScript, metadata/JSON-LD compile, static generation |
| Manual QA | Per launch | Factual accuracy, tone, photography, mobile and assistive-tech checks |

Errors stop the process. Warnings are advisory. Notes document deliberate demo placeholders and policy outcomes.

---

## 13. Safe change procedure

1. Create a branch.
2. `npm run onboard -- --template > venue.json` and edit, **or** duplicate an existing record and change every field.
3. `npm run onboard -- --file venue.json --dry-run`.
4. `npm run onboard -- --file venue.json` (writes a backup to `data/.backups/`).
5. `npm run validate:data`.
6. `npm run build`.
7. Review the generated page, sitemap and JSON-LD.
8. Commit the JSON and any new images together.

To migrate beyond JSON, keep the exported `Location[]` contract in `lib/locations.ts` and replace only the loader/mapper. Components, metadata and JSON-LD can remain unchanged.

---

## 14. Client site documents

The admin-managed client sites use separate JSON documents. They are not part of `lib/schema.ts`; their Zod schema is `lib/sites/schema.ts`.

### `data/sites.json`

```json
{
  "updated_at": "2026-12-14T12:00:00.000Z",
  "sites": []
}
```

Each site contains the existing fields (`id`, `slug`, `clientName`, `status`, `themeId`, `domains`, `business`, `pages`, `seo`, `notes`, audit timestamps) plus:

| Field | Type | Notes |
| --- | --- | --- |
| `plan` | `"starter" \| "growth" \| "pro" \| "custom"` | Optional for compatibility. Missing plans are treated as `custom`. |
| `cta` | object | Site-wide required CTA: `enabled`, `eyebrow`, `title`, `body`, `primaryLabel`, `primaryHref`, `secondaryLabel`, `secondaryHref`, `showSocial`. Links accept `@contact`, `@directions`, `@catalog`, a path or a full URL. |
| `offPage` | `{ activities: [] }` | Manual off-page SEO records: `id`, `type`, `title`, `url`, `status`, `date`, `notes`. |
| `forms` | object | Contact/newsletter settings: enabled flags, consent text, notification note. |
| `labels` | object | Optional wording overrides. |

Allowed off-page types: `google_business`, `citations`, `backlinks`, `social`, `reviews`, `content`, `directories`, `other`. Allowed statuses: `planned`, `in_progress`, `done`.

### `data/themes.json`

Each theme has `id`, `name`, `description`, `industry`, `tokens`, `builtIn` and timestamps. Built-in themes can be edited but not deleted. `tokens` contains colours, fonts, layout, hero/button styles, component colours and effect defaults.

### `data/inbox/`

Visitor submissions are stored per site in hashed JSON files, for example `data/inbox/<hashed-site-id>.json`. They are excluded from Git, content backups and site duplication. An entry contains the contact details, message, page, timestamp, consent state and basic request metadata. Never move this directory into `sites.json` or commit real submissions.

### Validation and writes

- `npm run validate:data` validates the platform directory records.
- Admin writes are validated by Zod, serialised in-process and backed up before replacement.
- `npm run build` type-checks the admin models but does not validate every saved client site. Use the admin UI and `validate:data` before deployment.
- Keep `data/sites.json`, `data/themes.json`, uploads and `data/inbox/` on persistent storage.
