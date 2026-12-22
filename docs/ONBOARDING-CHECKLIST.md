# Onboarding checklist

For client websites start with [US industry designs](ADMIN.md#us-industry-designs). Use the generated site ID and `/sites/{slug}` preview, then the client's mapped domain. Directory-specific `/locations/` paths and IDs below apply only to the separate static directory. For retail, shops and services substitute the product or service catalog and contact action for menus and reservations.

**Owner:** location data lead
**Reviewer:** editor / operator
**Release:** developer or deployment owner

---

## Phase 0 — Assign the record

- [ ] Confirm the venue is a real, currently trading business (or explicitly mark it `draft`).
- [ ] Choose a permanent `business_id`, e.g. `biz_<venue>_<neighbourhood>`.
- [ ] Choose URL slugs that will not need to change:
  - `city_slug` (e.g. `miami`)
  - `neighbourhood_slug` (e.g. `wynwood`)
  - `slug` (e.g. `the-green-room`)
- [ ] Confirm the final route: `/locations/{city_slug}/{neighbourhood_slug}/{slug}`.
- [ ] Confirm the business category and Schema.org type (`Restaurant`, `BarOrPub`, `CafeOrCoffeeShop`, `LocalBusiness`).
- [ ] Add the record with `status: "draft"` until every item below is complete.

> Changing a slug after launch breaks inbound links and search equity. If it is unavoidable, add redirects at the hosting/CDN layer.

---

## Phase 1 — Collect verified facts

Take these from the operator, the venue's official website, or a signed onboarding form. Do not copy stale aggregator data.

### Identity and contact

- [ ] Trading name and legal entity name.
- [ ] Category, cuisine tags and price range.
- [ ] Tagline, short description and long-form story.
- [ ] Atmosphere, experience and at least two concrete unique details.
- [ ] Phone in E.164 format and a human-readable display format.
- [ ] Public email address.
- [ ] Official website URL.
- [ ] Reservation/ordering URL and the correct label (“Reserve a table”, “Order ahead”, etc.).
- [ ] Whether the venue accepts reservations.
- [ ] Menu URL (external or on-page `#menu`).
- [ ] Google Maps URL, Apple Maps URL and, if available, the verified Google Place ID.
- [ ] Up to three social profiles with handles.
- [ ] Timezone (IANA, e.g. `America/New_York`).

### Address and location

- [ ] Street address, neighbourhood, city, region, postal code, country.
- [ ] Latitude and longitude taken from the venue's map pin — not the neighbourhood centroid.
- [ ] Nearby landmarks (name, walking/driving distance, useful note).
- [ ] Parking, transit, rideshare and walking guidance.
- [ ] Accessibility notes for the FAQ (step-free entry, restrooms, seating).

### Hours

- [ ] Seven days of trading hours in 24-hour time.
- [ ] Overnight closes represented correctly (e.g. Friday 17:00–02:00).
- [ ] Split service periods if applicable.
- [ ] Kitchen/last-seating note.
- [ ] Upcoming holidays and special events with dates and notes.
- [ ] Any temporary closure window and reason.
- [ ] Hours checked against the venue's own website/Google profile within the last 30 days.

### Menu and reputation

- [ ] Menu intro and at least one section with priced items.
- [ ] Dietary legend and allergy statement.
- [ ] Signature items marked.
- [ ] Review platform profile URLs (Google, Yelp, TripAdvisor, Resy, etc.).
- [ ] Testimonials: **only** if written permission and a source URL exist. Otherwise leave `testimonials` empty. Never invent quotes or ratings.

### FAQs

- [ ] 6–10 questions covering location, hours, booking, parking, accessibility, dietary needs and large groups.
- [ ] Every answer is factual, concise and consistent with the structured data.
- [ ] No FAQ duplicates a question already answered elsewhere with conflicting details.

---

## Phase 2 — Prepare photography

- [ ] 5–8 photographs: exterior, interior, food, drinks, atmosphere.
- [ ] Client owns or has licensed every image, including people visible in the frame.
- [ ] Export at 1600–2400 px on the long edge, WebP quality ~78–82.
- [ ] Descriptive kebab-case filenames, e.g. `the-green-room-courtyard-dusk.webp`.
- [ ] Place files in `public/images/`.
- [ ] Write alt text that describes the scene (at least 10 characters), not “image of restaurant”.
- [ ] Write a short caption and choose a category: `exterior`, `interior`, `food`, `drinks`, `atmosphere`, `events`.
- [ ] Record the photographer/licence in `credit`.
- [ ] Choose one gallery image as `primary_image`; choose one (often the same) as `seo.og_image`.
- [ ] Check each file is under ~500 KB where possible.

---

## Phase 3 — Enter the data

```bash
# From the project root
npm run onboard -- --template > venue.json
```

Edit `venue.json`:

- [ ] Replace every placeholder (`replace-business-id`, Lorem-style copy, demo links).
- [ ] Set `status` to `"draft"` while working.
- [ ] Set `seo.robots` to `"noindex,nofollow"` while drafting.
- [ ] Confirm `seo.canonical_path` is exactly the route.
- [ ] Confirm `primary_image` and `seo.og_image` appear in `images[].src`.
- [ ] Remove or replace all demo `.example` domains.
- [ ] Check the title is 20–75 characters and the description is 100–170 characters.

Validate without writing:

```bash
npm run onboard -- --file venue.json --dry-run
```

Publish the record:

```bash
npm run onboard -- --file venue.json
```

The script validates the complete database and writes a timestamped backup to `data/.backups/` before changing `data/locations.json`.

Then set the record to published when approved:

```json
"status": "published",
"featured": true,
"seo": { "robots": "index,follow" }
```

Apply the change with `--replace`:

```bash
npm run onboard -- --file venue.json --replace
```

---

## Phase 4 — Editorial review

- [ ] Read the page aloud; remove marketing filler and unverifiable claims.
- [ ] No “best”, “award-winning”, “#1” or rating claims without evidence.
- [ ] Menu prices and item names match the current menu.
- [ ] Hours, phone and address match the signed-off source.
- [ ] FAQ answers do not contradict opening hours or booking links.
- [ ] The story does not imply a review rating.
- [ ] Image captions and alt text are accurate.
- [ ] Legal name and copyright are correct.
- [ ] Demo disclosure is removed only when **all** records are real (`NEXT_PUBLIC_DEMO_MODE=false`).

---

## Phase 5 — Local QA

```bash
npm run validate:data
npm run build
npm run start
```

- [ ] Open the venue URL at desktop and mobile widths.
- [ ] Check the page in the browser console: no errors.
- [ ] Confirm all images load; scroll through the gallery to trigger lazy loading.
- [ ] Confirm the map pin points to the door.
- [ ] Click every phone, email, reservation, menu, website, map and social link.
- [ ] Confirm external links open in a new tab with `rel="noopener noreferrer"`.
- [ ] Check the open/closed badge against the venue's local time.
- [ ] Check special hours and temporary closure display.
- [ ] Tab through the page; focus is visible and order is logical.
- [ ] Open the mobile menu; focus is trapped, Escape closes it, focus returns to the trigger.
- [ ] Confirm no horizontal scrolling at 390 px and 1440 px.
- [ ] Confirm the mobile sticky bar shows the right actions.
- [ ] Confirm the 404 page returns HTTP 404 and `noindex`.
- [ ] Validate JSON-LD with the Rich Results Test.
- [ ] Confirm the canonical URL, OG image and robots directives in the page source.
- [ ] Confirm the venue appears in `/locations` and `/sitemap.xml`.

---

## Phase 6 — Launch

- [ ] `NEXT_PUBLIC_SITE_URL` is the production HTTPS origin.
- [ ] `NEXT_PUBLIC_SITE_NAME` is correct.
- [ ] `NEXT_PUBLIC_GA_ID` is set (or intentionally blank).
- [ ] `NEXT_PUBLIC_DEMO_MODE=false` only if every record is real.
- [ ] Search Console and Bing verification tokens are set.
- [ ] Deploy and run the post-deploy smoke test in [DEPLOYMENT.md](DEPLOYMENT.md).
- [ ] Submit the sitemap and request indexing for the new URL.
- [ ] Check the live page with the Rich Results Test and PageSpeed Insights.
- [ ] Add the URL to the operator's Google Business Profile website field if appropriate.

---

## Phase 7 — After launch

- [ ] Re-verify hours and menu monthly.
- [ ] Update `last_verified_at` whenever facts are checked, even if nothing changed.
- [ ] Replace seasonal menus and photos on schedule.
- [ ] Review GA4 events for broken or unused placements.
- [ ] Fix crawl errors and 404s within one week.
- [ ] Remove the record or set `status: draft` if the venue closes permanently; do not leave a live page with stale information.

---

## Stop conditions

Do not publish if any of these are true:

- Address, phone or hours are unverified.
- The venue has no licensed photography.
- The booking/menu link is broken or points to a competitor.
- The record still contains `.example` domains.
- A testimonial or rating lacks a source.
- The build fails or `npm run validate:data` reports errors.
- The page would publish personal data without consent.

---

## Sign-off

| Role | Name | Date | Signature |
| --- | --- | --- | --- |
| Operator / venue representative | | | |
| Content editor | | | |
| Developer / release owner | | | |
