# SPINUP — hospitality location platform

A reusable, database-driven SEO landing page system for bars, restaurants and cafés. Every venue gets a fast, accessible, location-first page generated from one validated record — no template rebuild, no duplicated copy, no unexplained schema.

The same deployment also runs a **master admin panel** for client sites: create a site, choose or design a theme, edit every page and section, upload photography, map a domain and publish. Everything is JSON-backed and validated; there is no external database to operate.

The repository ships with three clearly labelled demonstration venues in Miami so the complete system can be reviewed end to end.

- **The Green Room** — Wynwood · `/locations/miami/wynwood/the-green-room`
- **Palma Coffee** — Little Havana · `/locations/miami/little-havana/palma-coffee`
- **Casa Naranja** — Coconut Grove · `/locations/miami/coconut-grove/casa-naranja`

> **Demo content notice:** All business names, addresses, phone numbers, menus, reviews, links and photography are sample content. Contact details use reserved `.example` domains. Replace every record with verified client information and set `NEXT_PUBLIC_DEMO_MODE=false` before launch. See [docs/DATABASE.md](docs/DATABASE.md) and [docs/ONBOARDING-CHECKLIST.md](docs/ONBOARDING-CHECKLIST.md).

---

## What the system does

| Capability | Implementation |
| --- | --- |
| One template, many venues | `/locations/[city]/[neighbourhood]/[slug]` is statically generated from `data/locations.json` |
| Multi-site admin | `/admin` creates client sites, edits pages and business data, designs themes, uploads media, maps domains and publishes |
| Per-client sites | `data/sites.json` drives `/sites/[site]` previews and custom-domain rewrites via `proxy.ts` |
| Design system per client | `data/themes.json` stores palette, typography, layout, hero and button tokens applied as CSS variables |
| Unique SEO per venue | Title, description, canonical, keywords, robots, Open Graph and Twitter cards from the same record |
| Structured data | `Restaurant` / `BarOrPub` / `CafeOrCoffeeShop` / `LocalBusiness`, `OpeningHoursSpecification`, `BreadcrumbList`, `FAQPage`; `Review`/`AggregateRating` only when verified testimonials exist |
| Maps and directions | Google Maps embed from coordinates, plus Google and Apple Maps deep links |
| Hours | Weekly schedule, overnight periods, holiday/special hours, temporary closures, live “open now” status in the venue timezone |
| Menus | Structured menu sections priced per item, dietary tags and a dietary note panel |
| Photography | Local WebP images, descriptive filenames and alt text, responsive `next/image` delivery with AVIF/WebP negotiation |
| Accessibility | Semantic landmarks, skip link, visible focus, labelled controls, AA contrast, reduced-motion support |
| Core Web Vitals | Static HTML, no client-side data fetching, priority hero image, lazy below-fold media, immutable image caching |
| Analytics | GA4 loaded only when configured, with typed outbound events and placement parameters |
| Governance | Zod validation at build time, filesystem image checks, duplicate-ID/path guards, onboarding script with backups |

---

## Stack

- **Next.js 16.5.1** (App Router, Turbopack build)
- **React 19.3.1**
- **TypeScript 5.9**
- **Zod 4.6.7**
- **Hand-written CSS** with custom properties — no Tailwind or CSS-in-JS
- **Fraunces** (display) and **Manrope** (sans) via `next/font`
- **Node.js 24+** (required by the data scripts and Next.js)

No database server is required. The database is a version-controlled JSON document validated by the same schema used at runtime.

---

## Quick start

```bash
# 1. Install dependencies (Node 24+)
npm install

# 2. Create your local environment file
cp .env.example .env.local

# 3. Validate the location database
npm run validate:data

# 4. Start the development server
npm run dev
```

Open <http://localhost:3000>. The master admin panel is at <http://localhost:3000/admin>; in development the fallback password is `spinup-admin` and the recovery code is `spinup-recover`.

> On a serverless host, admin writes need persistent storage. See [docs/ADMIN.md](docs/ADMIN.md) and [docs/MULTI-SITE.md](docs/MULTI-SITE.md).

### Environment variables

All variables are optional for local development; sensible fallbacks apply.

| Variable | Purpose | Default |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin for metadata, JSON-LD, sitemap and OG URLs. No trailing slash. | `http://localhost:3000` |
| `NEXT_PUBLIC_SITE_NAME` | Platform name used in titles and footer | `SPINUP Locations` |
| `NEXT_PUBLIC_GA_ID` | GA4 measurement ID (`G-…`); blank disables analytics | blank |
| `NEXT_PUBLIC_DEMO_MODE` | Shows the sample-data disclosure unless set to `false` | `true` |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | Google Search Console verification token | blank |
| `NEXT_PUBLIC_BING_SITE_VERIFICATION` | Bing Webmaster verification token | blank |
| `NEXT_PUBLIC_PLATFORM_EMAIL` | Public platform contact address | `hello@spinup.example` |
| `ADMIN_PASSWORD` | Password for `/admin`. Required in production. | `spinup-admin` in development; disabled in production |
| `ADMIN_SESSION_SECRET` | HMAC key for the 12-hour admin session cookie | derived from the active password |
| `ADMIN_RECOVERY_CODE` | Recovery code for `/admin/forgot` password reset | `spinup-recover` in development; disabled in production |
| `EMPLOYEE_SESSION_SECRET` | Independent HMAC key for employee sessions | development fallback; required in production |

`NEXT_PUBLIC_*` values are embedded in the client bundle. Never put secrets in them.

---

## Admin panel in one minute

1. Sign in at `/admin`.
2. **Sites → New site**: name the client and choose a theme.
3. **Settings**: set the slug, status, mapped hostname and default SEO.
4. **Business**: enter address, contact, hours, menu, FAQs, socials and review links.
5. **Pages**: add pages, write sections and reorder blocks.
6. **Themes**: duplicate a built-in theme and change palette, type and layout.
7. **Media**: upload or pick photography.
8. Preview, connect DNS and HTTPS at your host, then select Published and click Publish site.

Full walkthrough: [docs/ADMIN.md](docs/ADMIN.md). Routing, domains and indexing: [docs/MULTI-SITE.md](docs/MULTI-SITE.md).

---

## Production build

```bash
npm run validate:data
npm run build
npm run start
```

The build statically prerenders the homepage, directory, all published location pages, the sitemap and robots.txt. Draft locations are excluded from the directory, sitemap and static params. A schema error fails the build rather than shipping an incomplete page.

Tenant previews and admin routes are dynamic. Current route output:

```
○ /                                  static
○ /locations                         static
● /locations/miami/wynwood/the-green-room
● /locations/miami/little-havana/palma-coffee
● /locations/miami/coconut-grove/casa-naranja
○ /robots.txt
○ /sitemap.xml
ƒ /admin, /admin/sites, /admin/themes, /admin/media
ƒ /sites/[site], /sites/[site]/[page]
ƒ /sites/[site]/sitemap.xml, /sites/[site]/robots.txt
ƒ Proxy (custom-domain rewrites)
```

On a persistent Node server, tenant edits and custom-domain changes apply on the next request without a rebuild.

---

## Add a business without touching the template

The onboarding script validates the new record with the same Zod schema as the site, checks duplicate IDs and canonical paths, and writes a timestamped backup before changing the database.

```bash
# 1. Print a template cloned from an existing record
npm run onboard -- --template > my-venue.json

# 2. Edit my-venue.json, then test it without writing
npm run onboard -- --file my-venue.json --dry-run

# 3. Publish the record
npm run onboard -- --file my-venue.json

# 4. Verify the generated page
npm run validate:data
npm run build
```

Other commands:

```bash
npm run onboard -- --file my-venue.json --replace   # update an existing business_id
npm run onboard -- --remove biz_example --dry-run   # preview removal
npm run onboard -- --remove biz_example             # remove a record
npm run seed:sites                                  # create demo sites/themes if missing
npm run seed:sites -- --force                       # reset demo sites/themes (backs up first)
```

Full field definitions and content rules: [docs/DATABASE.md](docs/DATABASE.md). Step-by-step launch process: [docs/ONBOARDING-CHECKLIST.md](docs/ONBOARDING-CHECKLIST.md).

---

## Project structure

```
app/
  layout.tsx                     Root metadata, fonts, WebSite JSON-LD, analytics
  page.tsx                       Platform homepage
  locations/page.tsx             Location directory + ItemList JSON-LD
  locations/[city]/[neighbourhood]/[slug]/page.tsx
                                 Location template (SSG, metadata, JSON-LD, UI)
  admin/                         Master admin panel, login and server actions
  sites/[site]/                  Tenant previews, layout, sitemap.xml, robots.txt
  sitemap.ts                     Published platform routes only
  robots.ts                      Crawl rules + sitemap + host
  not-found.tsx                  Branded 404
  globals.css                    Platform design system and responsive layout
components/                      Platform components
components/admin/                Admin forms, page editor, theme editor, media
components/site/                 Tenant header, footer, sections
data/locations.json              Static location directory (demo records)
data/sites.json                  Client sites, pages, business data, domains
data/themes.json                 Built-in and custom design themes
lib/
  schema.ts                      Zod location database + record schemas
  locations.ts                   Validation, mapping, repository queries
  sites/                         Site/theme schema, store, factory, SEO, JSON-LD
  admin/auth.ts                  Signed admin session cookie
  hours.ts                       Timezone-aware open/closed logic
  jsonld.ts                      Schema.org builders
  seo.ts                         Metadata builder
  analytics.ts                   Typed event contract
  site.ts                        Environment-driven site constants
proxy.ts                         Custom-domain rewrites and sitemap/robots routing
scripts/
  validate-data.mjs              Schema + filesystem + editorial checks
  add-location.mjs               Safe onboarding, replacement and removal
  seed-sites.mjs                 Seed or reset sites/themes demo data
public/images/                   18 local WebP demonstration photographs
public/uploads/                  Admin image uploads (commit or use object storage)
docs/                            Architecture, database, admin, multi-site, QA, deployment
```

---

## SEO and structured data

Each location page emits:

1. **Business JSON-LD** — name, legal name, URL, description, images, phone, email, postal address, coordinates, opening hours, price range, cuisine, menu, social profiles, map, reservation flag, area served, slogan and founding date.
2. **BreadcrumbList** — Home → Locations → venue.
3. **FAQPage** — exactly the FAQs rendered on the page.
4. **WebSite JSON-LD** — emitted once in the root layout.

Guarantees:

- The canonical path is generated as `/locations/{city_slug}/{neighbourhood_slug}/{slug}` and validated against the SEO record.
- `primary_image` and `seo.og_image` must exist in the venue gallery and on disk.
- Reviews are **not** fabricated. Demo records contain no testimonials, so no `Review` or `AggregateRating` markup is emitted. Review platform links open the real third-party platforms.
- Draft records are `noindex,nofollow`, excluded from the sitemap and unreachable through generated static params.
- The sitemap uses `updated_at` for platform pages and each venue's `last_verified_at` for detail pages.

---

## Analytics

With `NEXT_PUBLIC_GA_ID` set, the root layout loads GA4 once with IP anonymisation. Outbound actions emit typed events:

`directions_click`, `call_click`, `reservation_click`, `menu_click`, `website_click`, `email_click`, `social_click`, `review_click`, `location_card_click`.

Events include `location_id`, `location_name`, `placement`, and where relevant `provider` or `platform`. Full event table, suggested GA4 conversions and test procedure: [docs/ANALYTICS.md](docs/ANALYTICS.md).

---

## Quality gates

```bash
npm run validate:data   # schema, unique IDs/paths, image existence, SEO path, demo-domain notes
npm run build           # TypeScript + static generation; fails on invalid data
```

Verified in this repository:

- All three demo pages, directory, homepage, sitemap, robots and 404 return the expected status.
- Admin login, site CRUD, page editing, theme create/save/duplicate/delete and media upload/delete were exercised in a browser.
- Tenant previews render edited content, and draft previews emit `noindex, nofollow`.
- Custom-domain rewrites were checked with a Host header for `/`, inner pages, `/sitemap.xml` and `/robots.txt`.
- No console errors from duplicate React keys after the admin swatch fix.
- Lighthouse (The Green Room, mobile): **Accessibility 100 · Best Practices 100 · SEO 100**.
- JSON-LD parses and matches rendered content.
- Reduced-motion, keyboard focus and skip-link behaviour checked manually.

Details and limitations: [docs/QA-REPORT.md](docs/QA-REPORT.md).

---

## Documentation

| Document | Contents |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Data flow, rendering model, module responsibilities, extension points |
| [docs/ADMIN.md](docs/ADMIN.md) | Admin login, site/page/theme/media workflows, publishing and troubleshooting |
| [docs/MULTI-SITE.md](docs/MULTI-SITE.md) | Tenant routing, custom domains, canonical/indexing rules, scaling and operations |
| [docs/DATABASE.md](docs/DATABASE.md) | Every field, type, validation rule and content constraint |
| [docs/ONBOARDING-CHECKLIST.md](docs/ONBOARDING-CHECKLIST.md) | Client intake, data entry, asset preparation, QA and launch checklist |
| [docs/ANALYTICS.md](docs/ANALYTICS.md) | GA4 setup, event contract, conversions, privacy and testing |
| [docs/QA-REPORT.md](docs/QA-REPORT.md) | Test matrix, Lighthouse results, fixes, known limitations |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Vercel and Node deployment, domains, Search Console, rollback |

---

## Licence and ownership

Proprietary project scaffold prepared for SPINUP. Demonstration photography is sourced from Unsplash and must be replaced with licensed client photography before commercial launch. The demonstration business records are fictional.
