# Analytics

## 1. What is implemented

- GA4 is loaded once in `components/analytics.tsx` only when `NEXT_PUBLIC_GA_ID` is set.
- The tag uses `strategy="afterInteractive"` so it does not block first paint.
- Page views are sent by the standard GA4 config call.
- Outbound actions are tracked through `components/tracked-link.tsx` and `lib/analytics.ts`.
- IP anonymisation is enabled in the config call.
- When GA4 is absent, events are pushed to `window.dataLayer` so the contract still works in development and with a tag manager.

No analytics request is made when the measurement ID is blank.

Client sites also send `catalog_click` for product and service links, `contact_click` for inquiry buttons, `generate_lead` after a successful contact submission and `sign_up` after a newsletter subscription. Segment by hostname and `location_name`; use `item_name` for item-level links. Keep inquiry clicks separate from confirmed bookings or purchases. Submissions are stored in the per-site admin inbox, not sent as analytics parameters.

The required CTA band uses the normal action events with `placement: "tenant_cta"`. Social icons in the CTA band and footer report `social_click`.

## 2. Configuration

```bash
# .env.local
NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX
```

Rebuild/redeploy after changing the value. Because it is a `NEXT_PUBLIC_*` variable, it is embedded in the client bundle — never use it for secrets.

## 3. Event contract

Every event is a GA4 custom event with these shared parameters:

| Parameter | Source | Meaning |
| --- | --- | --- |
| `location_id` | business record | Stable venue ID |
| `location_name` | business record | Venue name |
| `placement` | component | Where the action was clicked |
| `provider` | map links | `google_maps` or `apple_maps` |
| `platform` | reviews/social | Platform name |
| `link_url` | `TrackedLink` | Destination URL |
| `link_text` | `TrackedLink` | Visible text when the child is a plain string |

### Events

| Event | Fires when a guest… | Typical placements |
| --- | --- | --- |
| `reservation_click` | opens the reservation/ordering link | `header`, `hero`, `final_cta`, `mobile_sticky`, `mobile_menu`, `footer` |
| `directions_click` | opens Google or Apple Maps | `hero`, `hero_address`, `address`, `visit`, `map_caption`, `final_cta`, `mobile_sticky`, `footer` |
| `call_click` | taps a `tel:` link | `header`, `hero`, `visit`, `contact_list`, `faq`, `final_cta`, `mobile_sticky`, `mobile_menu`, `footer` |
| `menu_click` | opens the menu link | `hero`, `menu_section`, `contact_list`, `footer` |
| `website_click` | opens the venue website | `contact_list`, `footer` |
| `email_click` | opens a `mailto:` link | `contact_list`, `faq`, `footer`, platform pages |
| `social_click` | opens a social profile | `footer`, `tenant_cta` |
| `review_click` | opens a review platform | review section |
| `contact_click` | opens an inquiry button | `hero`, `contact`, `tenant_cta`, `header`, `footer` |
| `catalog_click` | opens a product or service link | catalog sections, footer |
| `generate_lead` | submits the contact form successfully | contact form |
| `sign_up` | subscribes to the newsletter | newsletter form |
| `location_card_click` | opens a venue card | `home_hero`, `location_card` |

### Placement values in the current build

`address`, `contact`, `contact_form`, `contact_list`, `directory`, `faq`, `final_cta`, `footer`, `header`, `hero`, `hero_address`, `home_hero`, `location_card`, `map_caption`, `menu_section`, `mobile_menu`, `mobile_sticky`, `newsletter_form`, `operators`, `tenant_cta`, `visit`.

## 4. Recommended GA4 configuration

### Mark as conversions

- `reservation_click`
- `directions_click`
- `call_click`
- `generate_lead`
- `sign_up`

These are the actions with direct commercial intent. `menu_click`, `contact_click`, `catalog_click` and `website_click` are useful micro-conversions but may be noisier.

### Custom dimensions

Register these as event-scoped custom dimensions if you want to report on them:

| Dimension | Parameter | Scope |
| --- | --- | --- |
| Venue ID | `location_id` | Event |
| Venue name | `location_name` | Event |
| Placement | `placement` | Event |
| Map provider | `provider` | Event |
| Review platform | `platform` | Event |

### Explorations to build

1. **Venue performance** — conversions by `location_name`.
2. **Placement performance** — reservation clicks by `placement` to see whether the header, hero or sticky bar earns the click.
3. **Directions vs. calls** — compare intent by neighbourhood.
4. **Mobile vs. desktop** — segment conversions by device category.
5. **Landing page** — landing page × `location_id` to catch pages that attract traffic but not action.

## 5. Testing

### Local browser

1. Set `NEXT_PUBLIC_GA_ID` to a test GA4 property.
2. Run `npm run dev`.
3. Open GA4 → Admin → DebugView.
4. Click a reservation, directions, call, menu, website and review link.
5. Confirm each event and its parameters appear.

### Without GA4

Leave the ID blank and inspect the data layer:

```js
window.dataLayer.filter((entry) => entry.event)
```

Each entry should contain the event name and the expected parameters. This confirms tracking without sending data to Google.

### Network check

In DevTools → Network, filter for `google-analytics.com` or `region1.google-analytics.com`. Requests should appear only after interaction or the initial page view, and only when an ID is configured.

### Regression checklist

- [ ] No event fires twice for one click.
- [ ] Navigation is not blocked by tracking.
- [ ] External links still open in a new tab.
- [ ] Events include the right `location_id`.
- [ ] Mobile sticky actions report `placement: "mobile_sticky"`.
- [ ] Review links report the platform.
- [ ] A contact submission fires `generate_lead` and a newsletter subscription fires `sign_up`.
- [ ] No email address, phone number or free-text guest data is sent.

## 6. Privacy and consent

Current behaviour:

- GA4 loads when configured; there is **no consent banner** in this project. The contact and newsletter forms show inline consent copy and store the newsletter consent state.
- IP anonymisation is enabled.
- No personally identifiable information is intentionally sent to analytics. Form values stay in the per-site inbox.
- Form submissions are stored server-side; review retention and privacy obligations before launch.

Before launching in a jurisdiction that requires consent (for example the EEA/UK), add a consent management platform and gate the GA4 script behind consent. Update `components/analytics.tsx` so the tag loads only after the user grants analytics consent, and document the change here.

Do not send:

- names, emails, phone numbers or addresses of guests;
- reservation details;
- free-text notes;
- URL query strings containing personal data.

## 7. Key performance indicators

| KPI | Definition | Why it matters |
| --- | --- | --- |
| Reservation click-through rate | `reservation_click` / sessions on location pages | Primary commercial action |
| Directions rate | `directions_click` / sessions | High-intent visit signal |
| Call rate | `call_click` / sessions | Especially important on mobile |
| Menu engagement | `menu_click` / sessions | Consideration signal |
| Review outbound rate | `review_click` / sessions | Reputation research |
| Venue comparison | conversion rate by `location_name` | Identifies underperforming pages |
| Placement mix | share of conversions by `placement` | Optimises layout and CTA hierarchy |

Use a 28-day rolling window and compare like-for-like traffic sources. Do not optimise placement from a handful of clicks.

## 8. Limitations

- The current build has no server-side measurement protocol and no offline conversion import.
- The map iframe is a third-party embed; interactions inside it are not tracked by this code.
- If a browser blocks GA4, the data layer still receives events but GA4 will not report them.
- Event names are fixed by a TypeScript union; adding one requires a code change and a rebuild.
