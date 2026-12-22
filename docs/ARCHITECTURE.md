# Architecture

## 1. Design goal

One maintainable template must serve an unlimited number of hospitality venues. Adding a venue should be a **data operation**, not a development task. The architecture therefore separates four concerns:

1. **Truth** — `data/locations.json`, the only place business facts live.
2. **Contract** — Zod schemas that reject incomplete or inconsistent records at build time.
3. **Presentation** — a single dynamic route plus reusable components.
4. **Discovery** — metadata, JSON-LD, sitemap and robots derived from the same truth.

Nothing in a page is hand-written per venue. If a fact appears on a page, it comes from the record.

## 2. Rendering model

Next.js 16 App Router with static generation.

```
data/locations.json
        │
        ▼
databaseSchema.safeParse()          lib/locations.ts (module load)
        │                            throws on invalid data
        ▼
raw records ──mapLocation()──► Location[] ──► publishedLocations[]
                                                   │
             ┌─────────────────────────────────────┼─────────────────────────────┐
             ▼                                     ▼                             ▼
    generateStaticParams()                generateMetadata()              page component
    (published only)                      buildLocationMetadata()         JSON-LD + UI
             │                                     │                             │
             ▼                                     ▼                             ▼
    prerendered HTML                   canonical/OG/robots              Restaurant, Breadcrumb,
                                                                       FAQPage, WebSite
```

- The homepage, directory, sitemap and robots routes are static.
- Each location route is SSG via `generateStaticParams()`.
- There is no runtime database call and no client-side data fetching.
- Drafts are excluded from `publishedLocations`, therefore from static params, the directory and the sitemap. Direct visits return the 404 page.
- Build-time validation means an invalid record cannot ship. The build fails with field-level messages.

## 3. Modules

### `lib/schema.ts`

The executable specification of the database. It defines primitives (times, dates, slugs), nested objects (address, hours, menu, reviews, SEO), and cross-field refinements:

- exactly seven opening days, each once;
- closed days have no periods; open days have at least one;
- duplicate special-hour dates rejected;
- temporary closure end not before start;
- primary and OG images must be gallery members;
- canonical path must equal the derived route;
- database-level duplicate ID and path detection.

It exports raw inferred types consumed by the mapper.

### `lib/locations.ts`

The repository and anti-corruption layer.

- Imports the JSON document.
- Validates it once at module load, throwing a readable error on failure.
- Maps snake_case persisted fields to camelCase domain objects.
- Exposes `publishedLocations`, path lookup, city grouping, featured selection, related venues, address formatting, map embed URL/title and directory statistics.
- Case-insensitive URL lookup prevents duplicate route variants.

The domain `Location` type is what components and metadata builders see. Raw persistence shape never leaks into UI code.

### `lib/hours.ts`

Timezone-aware opening logic:

- `Intl.DateTimeFormat` converts “now” into the venue timezone.
- Special hours override the weekly schedule for a date.
- Overnight periods (e.g. 17:00–02:00) are handled both after midnight and in the previous-day check.
- Temporary closures suppress “open now” and next-opening calculations.
- “Next opening” searches seven days ahead across special hours.
- `getStructuredOpeningHours()` produces Schema.org `OpeningHoursSpecification` entries.

The open/closed badge is rendered on the server, so it is correct in the initial HTML without JavaScript.

### `lib/seo.ts`

A single metadata builder used by the homepage, directory and location template. It produces:

- absolute canonical URL;
- robots and Googlebot directives including large image previews;
- Open Graph website metadata;
- Twitter summary-large-image metadata;
- absolute image URL.

Location metadata uses `absoluteTitle` so each venue's SEO title is not suffixed twice.

### `lib/jsonld.ts`

Pure builders returning plain objects. `components/json-ld.tsx` serialises them into `<script type="application/ld+json">` with `dangerouslySetInnerHTML` after escaping `<` characters.

- `buildBusinessJsonLd` — type-driven local business entity.
- `buildBreadcrumbJsonLd` — three-level breadcrumb matching visible navigation.
- `buildFaqJsonLd` — generated from the same FAQ array rendered in the accordion.
- `buildWebsiteJsonLd` — once in the root layout.
- `buildLocationsItemListJsonLd` — directory listing.

Review policy is enforced by omission: no `Review` or `AggregateRating` node exists in the codebase. Adding verified testimonials does not automatically create rating markup.

### `lib/analytics.ts` and `components/tracked-link.tsx`

- A union type defines the only allowed event names.
- `trackEvent` uses `gtag` when GA4 is present, otherwise pushes to `dataLayer`.
- `TrackedLink` is a client boundary that tracks a click without blocking navigation, adds `target="_blank"` and `rel` for external HTTP links, and preserves consumer `onClick` handlers.
- Placement parameters distinguish header, hero, menu, visit, FAQ, final CTA, mobile sticky and footer actions.

### Components

| Component | Responsibility |
| --- | --- |
| `site-header` | Sticky platform or venue header, desktop nav, mobile menu, primary actions |
| `site-footer` | Contact block, social profiles, quick links, demo disclosure |
| `mobile-nav` | Accessible mobile navigation dialog with focus handling |
| `mobile-actions` (in page) | Sticky mobile reservation / directions / call bar |
| `location-card` | Directory and related-venue card with image, status, address, price |
| `open-status` | Server-rendered live status badge and today's hours |
| `hours-table` | Weekly schedule, special hours and closure notices |
| `gallery` | Responsive photo grid with captions and credits |
| `menu` (in page) | Structured sections, signature tags, prices, dietary tags |
| `reviews` | Verified-platform links; testimonial rendering only when data exists |
| `faq-list` | Native `<details>` accordion, keyboard accessible without JavaScript |
| `json-ld` | Safe script emission |
| `icons` | Inline SVG icon set, no icon-font dependency |

## 4. Routing and URL policy

```
/                                             platform homepage
/locations                                    directory
/locations/{city_slug}/{neighbourhood_slug}/{slug}
```

- Slugs are lowercase kebab-case, validated by regex.
- `trailingSlash: false` gives one canonical form.
- The route path is derived from slugs and stored as `seo.canonical_path`; equality is enforced.
- Unknown paths render the branded 404 with `noindex,follow`.
- Case variations resolve to the same record (lookup lowercases segments) but the canonical tag always points to the stored form.

## 5. Data flow for a request

For a prebuilt page:

1. CDN serves static HTML and RSC payload.
2. `next/image` negotiates AVIF/WebP from local sources; `/images/*` is cached immutably.
3. `Analytics` loads GA4 after hydration only if configured.
4. `TrackedLink` handles outbound clicks; no other client state is needed.
5. The open/closed badge is computed on the server for the initial HTML, then a small client component refreshes it every 60 seconds so overnight and closing states stay accurate without a rebuild.

## 6. Styling and design system

`app/globals.css` contains:

- CSS custom properties for bone, forest, orange, muted and line colours;
- fluid type scale using `clamp()`;
- layout containers and responsive grids;
- component-level classes;
- focus-visible styles, skip link, reduced-motion media query;
- mobile breakpoints and the sticky action bar.

No utility framework. Class names are semantic and scoped by component naming convention (`site-header__brand`, `menu-item__price`). The palette was adjusted to meet WCAG AA contrast, verified with Lighthouse and axe.

## 7. Security and caching

`next.config.ts` adds:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `Referrer-Policy: strict-origin-when-cross-origin`
- restrictive `Permissions-Policy`
- HSTS (production HTTPS assumption)
- immutable one-year caching for `/images/*`
- `poweredByHeader: false`

All external content is data, never executable. JSON-LD is escaped before injection. No untrusted HTML is rendered.

## 8. Extension points

| Need | Change |
| --- | --- |
| New venue | Add a JSON record via `npm run onboard` |
| New city or neighbourhood | New slug values in a record; directory groups automatically |
| New business type | Extend `schema_type` enum and, if needed, the JSON-LD builder |
| New menu field | Add to Zod schema, raw type, mapper, domain type, UI |
| Real reservations | Put the booking URL in `reservation_url`; no code change |
| Verified reviews | Populate `reviews.testimonials`; UI renders them. Review schema remains intentionally absent |
| CMS or API | Replace the JSON import in `lib/locations.ts` with an adapter returning the same `Location[]`; the rest of the app is unchanged |
| ISR / live hours | Export `revalidate` on the location route or fetch time-sensitive status client-side |

## 9. Deliberate trade-offs

- **JSON over a database** keeps deployment simple, reviewable and versioned. It suits dozens to low hundreds of venues. Beyond that, move the repository layer to a CMS/DB while preserving the domain type.
- **Hybrid open status** uses a server-computed initial badge for the first paint and a minute-level client refresh for accuracy. The trade-off is one small client component; the visible state is still useful before hydration.
- **No rating schema** sacrifices potential rich-result stars but avoids a manual-action risk. This is intentional and documented in the UI.
- **Hand-written CSS** adds maintenance cost but removes a build dependency and keeps the payload small.

## 10. Admin and multi-site layer

The client-site platform is layered on top of the original location template without changing it.

```
data/sites.json ──► lib/sites/store.ts ──► app/sites/[site]/* ──► tenant HTML
data/themes.json ──┘          │
                              ├──► lib/sites/{schema,factory,theme,seo,jsonld}.ts
                              ├──► app/admin/* server actions (validated writes)
                              └──► proxy.ts (custom-domain host map)
```

### Storage and validation

- `data/sites.json` holds sites, pages, sections, business facts and domains.
- `data/themes.json` holds design tokens and built-in flags.
- Both are validated by `lib/sites/schema.ts` on every read.
- Writes go through `updateSite` / `upsertTheme` with an in-process queue, atomic temp-file rename and timestamped backups.

### Rendering

- Tenant previews are dynamic: `/sites/[site]` and `/sites/[site]/[page]`.
- A tenant layout resolves the theme, applies tokens as CSS custom properties and chooses the base path (`/sites/<slug>` or `""` on a custom domain).
- Sections are rendered by `components/site/tenant-sections.tsx`; one page builder serves every client.
- Sitemap and robots are per-site route handlers, so each site advertises only its own URLs and canonical host.

### Admin

- `/admin` is protected by a signed `HttpOnly` cookie; every server action re-checks the session.
- Forms post to server actions in `app/admin/actions.ts`, which validate with Zod and write through the store.
- The page editor manipulates a structured section array rather than HTML.
- The theme editor edits tokens; the preview applies them live.
- Media uploads write to `public/uploads/` with type and size checks.

### Custom domains

`proxy.ts` calls `findSiteByDomain` at request time and rewrites non-reserved paths, including `/sitemap.xml` and `/robots.txt`, only for published sites.

### SEO invariants

- Draft and archived sites are always `noindex, nofollow` and canonicalise to the preview URL.
- Published sites canonicalise to their first mapped domain.
- Per-site sitemaps list all pages; draft/archived sites return an empty sitemap with `noindex`.
- No review or rating markup is produced for tenant sites either.

Operational documentation: [ADMIN.md](ADMIN.md) and [MULTI-SITE.md](MULTI-SITE.md).
