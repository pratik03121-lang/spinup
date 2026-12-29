# Admin panel

For technology selection, manual provisioning and approved source downloads, follow the [technology rollout guide](IMPLEMENTATION.md). To add the two WordPress starter designs, open **Themes → Add missing WordPress designs**. This adds missing IDs only.

The master admin panel is a private, password-protected area at `/admin`. It lets an operator create client sites, edit every page and section, design themes, upload imagery, map domains and publish — without touching source code.

When PostgreSQL is not configured, site, theme and account data is stored in these JSON documents:

- `data/sites.json` — client sites, pages, sections, business facts and domain mappings
- `data/themes.json` — design themes (tokens and layout character)
- `data/clients.json` — private client login records and password hashes (excluded from Git)
- `data/employees.json` — private employee login records and password hashes (excluded from Git)

Writes are validated with Zod, serialised through an in-process queue and backed up to `data/.backups/` before each change.

---

## 1. Access and authentication

### Environment variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `ADMIN_PASSWORD` | Password required at `/admin/login` | `spinup-admin` in development, **disabled in production** |
| `ADMIN_SESSION_SECRET` | HMAC key used to sign the session cookie | Derived from the active password |
| `ADMIN_RECOVERY_CODE` | Server-held code that unlocks `/admin/forgot` | `spinup-recover` in development, **disabled in production** |
| `EMPLOYEE_SESSION_SECRET` | Independent HMAC key for employee sessions | Development fallback, **required in production** |

Set a long, unique `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` and `ADMIN_RECOVERY_CODE` in every deployed environment. With `NODE_ENV=production` and no `ADMIN_PASSWORD`, login is refused and the panel is effectively locked.

### Password recovery

`/admin/forgot` resets the admin password without sending email:

1. Open **Forgot password?** on the sign-in page.
2. Enter the `ADMIN_RECOVERY_CODE` configured on the server.
3. Choose a new password of at least 10 characters and confirm it.
4. Sign in with the new password.

The new password is stored as a salted **scrypt** hash in `data/admin-auth.json` (file mode `0600`). That file is excluded from Git and must sit on persistent writable storage — a serverless filesystem resets it on every deploy, which reverts login to `ADMIN_PASSWORD`. Once a stored hash exists it takes precedence over `ADMIN_PASSWORD`, so remove `data/admin-auth.json` (or reset again) to return to the environment password.

Sessions are signed with `ADMIN_SESSION_SECRET` when it is set, so existing sessions stay valid until they expire. When the secret is unset it is derived from the active password, so a reset invalidates every existing session. The development recovery code is `spinup-recover`; never rely on that outside local development.

### Session behaviour

- Successful login sets the `spinup_admin` cookie.
- The cookie is `HttpOnly`, `SameSite=Lax`, `Secure` in production, and expires after **12 hours**.
- The token format is `<expiry>.<HMAC-SHA256>` and is verified in constant time.
- Every server action re-checks the session with `assertAdmin()`; the UI is not the security boundary.
- Signing out deletes the cookie and redirects to `/admin/login`.

### Local development

```bash
# .env.local (optional — the fallbacks work in development)
ADMIN_PASSWORD=choose-something-long
ADMIN_SESSION_SECRET=choose-a-random-string
ADMIN_RECOVERY_CODE=choose-a-separate-random-string
```

With no variables set, the development fallback password is `spinup-admin` and the recovery code is `spinup-recover`. Do not rely on these outside local development.

---

## 2. Dashboard

`/admin` summarises:

- total sites and their status (draft, published, archived);
- mapped domains and the theme assigned to each site;
- recent edits and page counts;
- shortcuts to sites, themes and media.

The sidebar links to **Dashboard**, **Sites**, **Clients**, **Employees**, **Themes**, **Media** and the public platform.

## Client logins and design previews

Open **Clients → Add client** after creating the client's site, or use **Create client login** from a site's editor to preselect that site. Each client login is assigned to one site. The client portal opens with a preview of the assigned website using the admin-selected theme, a plan-based SEO feature checklist, CTA preview and add-on requests. For an unpublished site, clients can submit home-page copy, button labels and images for review; the submitted content is not public until an admin reviews and publishes it. The client dashboard shows the design preview and launch progress, not the SEO report. Clients cannot edit site settings, themes, business details or publish directly.

The client email is the username. When creating a client, Master Admin sets a password (12 to 128 characters) and selects **Create client & email login details** to email the login URL (`/client/login`), username, and chosen password. The confirmation shows the selected site, username, and login URL. On first sign-in, the client sees a one-time welcome screen. Client submissions and add-on requests appear in the assigned site's editor. Start the admin review, then **Approve & publish website** to apply submitted home-page content and publish the site. Publishing validates the site's existing requirements; resolve any site validation errors before retrying. Add-on requests can be tracked from the same panel. Passwords are stored only as salted scrypt hashes. Master Admin can update the email or assigned site, activate/deactivate access, send a new password, or delete the login. Deactivation revokes existing sessions. A site cannot be deleted while a client login is assigned to it.

The admin site's SEO report summarizes the stored site audit, page indexability, finding priorities, and admin-recorded off-page activity. Organic traffic, keyword positions, paid search and trend history are not connected. When an admin imports competitor backlinks, the report shows a limited competitor snapshot, not management controls or a guarantee of complete web coverage.

Login emails require SMTP configuration. If delivery fails, the account remains inactive with **Pending email** status; correct the SMTP settings and use **Send / reset login details**. Configure a separate `CLIENT_SESSION_SECRET` in production. Keep `data/clients.json` on persistent private storage and back it up securely; it contains email addresses and password hashes.

| Variable | Purpose |
| --- | --- |
| `CLIENT_SESSION_SECRET` | Secret used to sign client sessions; required for client logins in production |
| `EMPLOYEE_SESSION_SECRET` | Separate secret used to sign employee sessions; required for employee logins in production |
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | SMTP submission port (typically 587 with STARTTLS or 465 with TLS) |
| `SMTP_SECURE` | Set to `true` for implicit TLS (port 465); port 587 uses required STARTTLS by default |
| `SMTP_USER` / `SMTP_PASSWORD` | SMTP authentication; set both or leave both blank when the server allows this app to relay mail |
| `SMTP_FROM` | Verified sender address, e.g. `SPINUP Reports <reports@example.com>` |

## Employee sales workspace

Only a signed-in Master Admin can create or disable employee accounts from **Admin → Employees**. Configure `EMPLOYEE_SESSION_SECRET` in production before creating employees. Employee accounts are stored in the shared PostgreSQL database when configured, otherwise in private `data/employees.json` with backups under `data/.backups/`.

Master Admin selects which sites appear in the read-only employee demo catalog from each site's editor. Employees can show those curated sites, run SEO audits on public URLs, and create client logins assigned to unassigned non-demo sites prepared by Master Admin. Employee-created clients are scoped to their creator; employees cannot see another employee's clients, edit sites, or create employee accounts. Master Admin can see client ownership from the Clients table.

---

## 3. Site workflow

### 3.1 Create a site

**Sites → New site**

1. Enter the client or venue name. The display name and slug are derived if left blank.
2. Choose a starting theme. Any theme in the library can be used, including a custom one.
3. Fill in the optional category, schema type, address, phone, email, plan and first domain. Starter hides the domain field because custom domains are not included.
4. Submit. The new site is created as a **draft** with a home page, standard starter pages and a required site-wide CTA.

A new site uses `/images/placeholder-venue.webp` until real photography is uploaded or selected.

### 3.2 Site editor tabs

Open a site from **Sites** or the dashboard. The editor has seven tabs:

| Tab | What it controls |
| --- | --- |
| **Settings** | Client name, slug, status, theme, plan, mapped hostnames, required CTA band, default SEO title/description/social image, branding, labels, internal notes |
| **Business** | Name, legal name, category, schema type, descriptions, address, coordinates, contact links, hours, menu, FAQs, socials, review links, price range, images |
| **Pages** | Page list, navigation visibility, add/delete pages, open the page editor. Adding pages is limited by the client plan. |
| **SEO, AI & GEO** | Audit, draft, review and save search metadata, image descriptions, social previews, GEO answers and citations across all pages |
| **SEO report** | Live on-page findings, page scores, off-page activity log and CSV/print export |
| **Forms & inbox** | Contact form and newsletter settings, consent text, submissions and CSV export |
| **Design** | Read-only summary of the assigned theme with a live preview, copy-and-customize and theme assignment |

Changes are saved per form. Status messages appear inline; validation errors name the field that failed.

### 3.3 Slug rules

- Lowercase letters, numbers and single hyphens.
- The preview URL is `/sites/<slug>`.
- A slug must be unique across sites; the editor rejects a duplicate and suggests an alternative.
- The home page slug is fixed as `home`; it renders at the site root.

### 3.4 Domains

- Enter one hostname per line (or comma-separated).
- Input is normalised to a lowercase hostname: protocol, path, port, leading `www.` and trailing dot are removed.
- A hostname cannot be mapped to two sites. The save is rejected with the conflicting site's name.
- Only **published** sites are routed on their mapped domains.
- Domain changes take effect on the next request. See [MULTI-SITE.md](MULTI-SITE.md).

### 3.5 Status

| Status | Preview | Custom domain | Search indexing |
| --- | --- | --- | --- |
| `draft` | Yes, at `/sites/<slug>` | No | `noindex, nofollow` |
| `published` | Yes, at `/sites/<slug>` | Yes, once connected | Indexable, canonical to the mapped domain |
| `archived` | Yes, at `/sites/<slug>` | No | `noindex, nofollow` |

Publishing sets `publishedAt` the first time. Archiving does not delete content.

### 3.6 Plans and feature limits

Choose the client plan in **Settings → Plan & feature limits** or when creating a site. Limits are enforced on the server, not only hidden in the UI.

| Plan | Pages | Custom domain | AI drafts | GEO answers | Theme copy | Off-page tracker |
| --- | --- | --- | --- | --- | --- | --- |
| Starter | 4 | No | No (local drafts) | No | No (shared theme) | No |
| Growth | 10 | Yes | Yes | Yes | Yes | Yes |
| Pro | 1000 | Yes | Yes | Yes | Yes | Yes |
| Custom / legacy | 1000 | Yes | Yes | Yes | Yes | Yes |

- Existing records with no `plan` field are treated as **Custom / legacy**, so upgrading the code never locks an existing build.
- Lowering a plan never deletes pages or domains. It blocks adding pages beyond the limit, adding new domains, creating theme copies, publishing GEO answers and logging off-page activity.
- The Starter report still includes on-page findings and page scores.

### 3.7 Required CTA band

Every page must show a call to action. Pages that already contain a `cta` section keep their own design; all other pages automatically receive the site-wide CTA band above the forms.

Configure it under **Settings → Required CTA band**:

- **Enabled** — turn the automatic band on or off. Keep it on unless the client explicitly asks otherwise.
- **Eyebrow, heading and body copy** — defaults use the neighbourhood/city and business name.
- **Primary and secondary buttons** — labels plus links. Links accept `@contact`, `@directions`, `@catalog`, an internal path such as `/menu`, or a full external URL.
- **Show social icons** — displays the profiles from **Business → Social profiles & review links** inside the CTA band.

The same profiles appear in the footer. Add only profiles the client controls; the icons map Instagram, Facebook, LinkedIn, YouTube, TikTok, X, Pinterest, Yelp, Google and WhatsApp, with a generic link icon for anything else.

### 3.8 Duplicate and delete

- **Duplicate** copies the entire site as a new draft, clears domains and publication state, appends “(copy)” to the client name and adds a note about updating domains. Use this to start a new client from an existing build.
- **Delete** permanently removes the site, its pages and its domain mapping. The browser asks for confirmation first.

---

## 4. Page editor

**Site → Pages → page title**

Each page has:

- title and slug (home slug fixed);
- SEO title and meta description;
- “show in navigation”;
- an ordered list of sections.

Sections can be reordered with the up/down controls, removed, or added from the section picker. Every section supports the fields relevant to its type.

### Section types

| Type | Typical use | Key fields |
| --- | --- | --- |
| `hero` | Page opener | Eyebrow, title, emphasis, body, image, alt text, layout, buttons |
| `text` | Story or long copy | Eyebrow, title, emphasis, body paragraphs, optional image |
| `gallery` | Photo grid | Title, body, gallery images with alt text and captions |
| `menu` | Menu section | Title, note; items come from **Business → Menu** |
| `hours` | Opening hours | Title, note; schedule comes from **Business → Hours** |
| `location` | Address and map | Title, body; map and address come from **Business** |
| `faq` | Questions | Title; questions come from **Business → FAQs** |
| `cta` | Conversion band | Title, emphasis, body, primary/secondary buttons |
| `contact` | Contact block | Title, body, buttons |
| `reviews` | Verified review links | Title, body; profiles come from **Business → Reviews** |

Buttons accept internal paths such as `/menu` or full external URLs. Images can be chosen from the upload library or the stock library, with a manual path fallback. Use **Upload image** beside an image field or **Replace with upload** on a gallery item to upload and select an image without leaving the editor. Gallery images can also be added directly with **Upload gallery image**.

Save the page before leaving. The preview link in the site header always opens the current draft.

---

### On-page SEO and AI

Choose **SEO & AI** for the whole site or **Pages → SEO** for one page. Check the search preview and expand **Image alt text** and **Social sharing & indexing**. Length guidance is an editorial check, not a ranking prediction. Leave canonical URLs blank for automatic routing. Noindex and externally canonicalised pages are excluded from the client sitemap. Draft and archived sites remain noindex.

Generate drafts for a single page or all pages. Review each proposal, choose **Use draft** or **Use all drafts**, edit as needed, then save. Suggestions update meta titles, descriptions and empty focus phrases, and can fill missing alt text from captions or known descriptions. Check against the actual image; leave decorative images blank. Social overrides, indexing controls and canonical URLs stay manual.

Local drafting runs without credentials. For OpenAI, set `OPENAI_API_KEY` in `.env.local` or your server's secret settings, optionally set `OPENAI_SEO_MODEL` (default `gpt-4.1-mini`), and restart the server. Never use a `NEXT_PUBLIC_` key. Generating with AI sends one request per selected page containing business context, copy, headings, related titles and image descriptions, not the image files or internal notes. API usage may incur charges. Failed requests fall back to visibly labelled local drafts.

### SEO report and off-page activity

Open **Site → SEO report** for a live report generated from the saved site record:

- overall, on-page and off-page scores plus a letter grade;
- page table with title/description lengths, indexability, issues and page scores;
- findings grouped as on-page, local SEO, technical, GEO and off-page;
- CSV download and a print view for client handover.

The score is a transparent checklist, not a Google ranking, traffic or revenue prediction. Re-run it after fixing items; nothing is stored except the off-page activity log.

**Off-page activity** is a manual record of verified work after launch: Google Business Profile, citations, backlinks and mentions, social profiles, review profiles, content/PR and industry directories. Add the item, date, verified URL, status (planned, in progress, done) and notes. Remove entries that were mistaken or are no longer valid. Never record purchased links, fake reviews or unverified citations.

Growth and above can use the off-page tracker. Starter returns the on-page report only.

### Competitor backlink research

Open **Site → SEO report → Competitor backlinks & guest-post research**. Enter a public competitor domain and either request an indexed Honeyb backlink page or import a CSV export:

- **Honeyb API** reads up to 100 backlinks per click. Each list request costs **$0.06 plus $0.0001 per returned row** (up to $0.07 for 100 rows). The UI confirms each paid request and displays the actual cost. Use **Load next page** to continue through the index. This is Honeyb's indexed coverage, not a guarantee of every backlink on the web.
- **CSV import** accepts files up to 5 MB and does not send the file or a provider key to Honeyb. Include a `Source URL` or `Referring page URL` column; target URL, source title, anchor, follow status, dates and domain rank are optional. Rows that point outside the entered competitor domain, have invalid URLs or are duplicates are skipped.
- Honeyb credentials are server-only. Add `HONEYB_API_KEY` to `.env.local` for local use or the deployment's secret settings, then restart the app. Never use a `NEXT_PUBLIC_` variable or paste the key into chat. Honeyb uses prepaid credits and charges API calls at its published rates.
- Editorial/guest-post labels are URL/title signals, not verification. Location-aware search ideas use the site's neighbourhood, city and business category; imported competitor anchor themes help seed an original guest-post brief and outreach draft. Review every publisher and earn links through useful, original contributions. The app does not send outreach or publish content automatically.
- Research is capped at 20 competitor records, 10,000 rows per record and 20,000 backlink rows per site. Remove older records to free storage.

### US industry designs

Click **Preview** or a thumbnail to explore a saved theme with a fictional business. Use the selector or arrows to compare designs and switch between full width, tablet and mobile. Navigation opens sample pages inside the preview. **Use design** starts a new draft without copying any sample data. The preview is admin-only. Stock images in `public/samples` are local WebP crops from Unsplash (`https://images.unsplash.com/photo-{filename without extension}`).

Open **Themes**, filter by industry and click **Use design**, or choose an industry in **New site**. Select the most specific applicable Schema.org type. The industry sets up Home, a catalog page, About and Visit. A design can be used across industries. Switching the design on an existing client preserves its pages, catalog and SEO. If changing the business type later, review the existing page names, URLs, labels and copy manually.

| Industry | Designs | Catalog route |
| --- | --- | --- |
| Retail | Union Supply, Market Basket | `/products` |
| Specialty shops | Soho Atelier, Wildflower Lane | `/collections` |
| Business & services | Civic Partners, Field Works | `/services` |
| Restaurants | Hudson Table, Pacific Kitchen | `/menu` |
| Cafés & bakeries | Morning Press, Sunroom Bakery | `/menu` |
| Bars & pubs | After Hours, Tap District | `/drinks` |

Enter the actual city, neighborhood and address when creating the site, since they seed the editable page copy. In **Business**, enter catalog groups and items with prices, features, specific photo descriptions and destination links. Set an external catalog URL only if it should replace the built-in destination. The special button links `@catalog`, `@contact` and `@directions` resolve from the business record. Gallery, FAQ and review blocks can stay empty until approved content is available. Use only original testimonials with attribution and a source URL.

Before publishing, replace sample content and photos, verify the local time zone, hours and pin, set and test both directions links, then confirm the details under **Business → Details**. Check **SEO & AI** for each page, including the social image, then follow the onboarding checklist. The confirmation records an operator check; it does not verify a listing with Google or Apple.

## 5. Business data

**Site → Business**

The business form is the source for the rendered site and JSON-LD:

- identity, legal name, category and Schema.org type;
- tagline, short description and long description paragraphs;
- address, neighbourhood, city, region, postal code and country;
- latitude/longitude and map links;
- phone, display phone, email, website, reservation URL and label;
- hours, timezone, special hours and temporary closures;
- menu intro and sections (items, prices, dietary tags);
- FAQs, social profiles, verified review profile links;
- cuisine, price range, reservation flag;
- primary image, gallery and alt text.

Do not invent reviews, ratings or testimonials. The reviews section links to real third-party profiles only; no `Review` or `AggregateRating` JSON-LD is generated.

---

## 6. Themes

**Themes** lists 24 editable starter designs plus any custom designs. Saving a theme updates every site assigned to it. Duplicate it before making changes for just one client, then assign that copy in **Sites → Settings**.

### Create a theme

1. **Themes → New theme**.
2. Name it and add a description of at least 10 characters.
3. Optionally start from an existing theme as a preset.
4. Submit. The theme editor opens.

### Theme editor

| Group | Controls |
| --- | --- |
| Identity | Name and description |
| Palette | Page background, surface, body ink, muted text, accent, accent text, dark section, dark section text, hairline |
| Typography | Display and body typeface, heading weight, heading tracking, corner radius |
| Layout & components | Layout character (editorial, minimal, classic, bold), hero treatment (full, split, minimal), button style (solid, outline, pill) |

A live preview shows a sample hero and call to action. **Replay animation** plays the selected entrance. The sample wording is illustrative; change the real wording under **Sites → Pages**.

- **Animation, images & sizing** sets entrance style, easing, duration, delay, travel distance for slide/rise, image focus, brightness, saturation, overlay strength, spacing, heading and paragraph scale and content width. Motion respects visitors' reduced-motion preferences.
- **Pages → Edit → section → Animation, image focus & sizing** overrides individual settings. **Use theme settings** clears the overrides. Save the page and open Preview to check the result.
- The hero uses the section photo first, then the theme cover, then the business photo. Clear the section photo to inherit. Minimal heroes are text-only; split heroes show the image beside or below the text. Overlay strength applies to full covers and image CTAs.
- **Settings → Branding** controls the logo, footer text, platform credit and custom labels. **Business** controls shared data including prices and hours. Menu sections with empty body copy use the business menu introduction.

### Theme lifecycle

- **Duplicate** creates an editable copy named “<name> copy”.
- **Delete** removes a custom theme. Built-in themes cannot be deleted.
- Reassign all sites using a theme before deleting it.
- The theme list is cached per request; navigate back to **Themes** after saving to see updated swatches.

---

## 7. Media

**Media** provides two sources:

1. **Uploads** — WebP, AVIF, JPEG, PNG or SVG up to 8 MB. Files are stored in `public/uploads/` and referenced as `/uploads/<name>`. Inline image-field and gallery upload buttons use the same validation.
2. **Stock library** — the existing `public/images/` assets, with a copy-path control.

Uploads are server-disk writes. On serverless or ephemeral hosts, use object storage or commit the files to the deployment; otherwise uploaded files disappear on redeploy.

Deleting an upload is permanent. Sites that still reference the path will show a broken image, so update the site first or keep the file.

---

## 8. Publishing a client site

1. Finish **Business**, **Pages** and **Design**.
2. Open **Settings** and set:
   - status to **Published**;
   - the production hostname(s);
   - the default SEO title, description and social image.
3. Save, then open the preview and review every page at desktop and mobile widths.
4. Add the hostname to the hosting provider or reverse proxy.
5. Point DNS at the host and confirm HTTPS.
6. Submit the client sitemap to Search Console and validate structured data.

Detailed routing and DNS behaviour: [MULTI-SITE.md](MULTI-SITE.md).

### Pre-launch checks

- [ ] Real business name, address, phone, email and hours.
- [ ] Reservation/order links tested end to end.
- [ ] Menu prices and dietary notes match the venue.
- [ ] Photography is licensed, compressed and has alt text.
- [ ] Every page has a unique SEO title and description.
- [ ] Every page shows a working CTA; the required CTA band matches the client's booking path.
- [ ] Social icons point to profiles the client controls.
- [ ] The SEO report has no unresolved high-severity findings.
- [ ] Off-page work is recorded only after it is verified.
- [ ] Social share image resolves over HTTPS.
- [ ] No placeholder copy or `lorem ipsum` remains.
- [ ] Reviews link only to real profiles; no invented ratings.
- [ ] Draft/archived sites still render with `noindex`.
- [ ] Custom domain, `/sitemap.xml` and `/robots.txt` return 200 after publishing.
- [ ] GA4 (if configured) receives a page view.

---

## 9. Data, backups and concurrency

- Each write creates a timestamped copy of the previous file in `data/.backups/`.
- Writes are atomic (temp file + rename) and serialised in-process.
- This is an administrator tool, not a multi-tenant CMS. Do not run several app instances against the same JSON files; concurrent writers on different processes can overwrite each other.
- Keep `data/` on a persistent volume, or move the storage layer to a database before running on ephemeral/serverless infrastructure.
- The JSON files belong in version control. Review diffs before deploying content changes.

---

## 10. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Login says admin access is disabled | `NODE_ENV=production` and no `ADMIN_PASSWORD` | Set the variable and restart/redeploy |
| Login redirects back to the form | Wrong password, expired cookie, or changed session secret | Sign in again; confirm both env vars |
| Forgot-password page is disabled | `NODE_ENV=production` and no `ADMIN_RECOVERY_CODE` | Set the variable, then reset or update `ADMIN_PASSWORD` |
| Reset succeeded but the old password still works | `data/admin-auth.json` is not on persistent storage | Move `data/` to a persistent volume and reset again |
| “That domain is already mapped” | Another site owns the hostname | Remove it from the other site first |
| Custom domain shows the platform or wrong site | Incorrect hostname, unpublished site or proxy configuration | Check status, mapped domain, DNS and forwarded Host |
| Saved theme not visible on a site | Different theme is assigned | Select it in **Settings → Theme** |
| Upload disappeared after deploy | Ephemeral filesystem | Use persistent storage or commit uploads |
| Page save rejects the slug | Duplicate slug or invalid characters | Use lowercase letters, numbers and hyphens |
| Site preview is `noindex` | Site is draft or archived | Publish it if it should be indexed |

More on routing and domain behaviour: [MULTI-SITE.md](MULTI-SITE.md). Deployment: [DEPLOYMENT.md](DEPLOYMENT.md).
