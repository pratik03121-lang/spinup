# Deployment

## 1. Overview

This is a standard Next.js 16 App Router application. It prerenders the marketing pages and every published location at build time. It does not require a database server, object storage or background workers.

For live admin editing use **Node.js 24+ behind a reverse proxy** with persistent writable storage. Vercel supports read-only deployments of this file-backed version.

The production build must have the final canonical origin available as `NEXT_PUBLIC_SITE_URL`, because canonical tags, JSON-LD, Open Graph URLs, robots and the sitemap are generated at build time.

---

## 2. Pre-deployment checklist

- [ ] `npm run validate:data` passes with **0 errors**.
- [ ] `npm run build` passes locally.
- [ ] Every demo record has been replaced or is intentionally marked as demo.
- [ ] No `.example` domains remain in production records.
- [ ] `NEXT_PUBLIC_SITE_URL` is the live HTTPS origin, with no trailing slash.
- [ ] `NEXT_PUBLIC_SITE_NAME` is correct.
- [ ] `NEXT_PUBLIC_GA_ID` is set or deliberately blank.
- [ ] `NEXT_PUBLIC_DEMO_MODE=false` only if every record is real.
- [ ] `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` and `ADMIN_RECOVERY_CODE` are set to long, unique values.
- [ ] `CLIENT_SESSION_SECRET` is set to a separate long, unique value if client report logins are enabled.
- [ ] `EMPLOYEE_SESSION_SECRET` is set to a separate long, unique value if employee logins are enabled.
- [ ] SMTP settings are configured and tested before creating client accounts that need email delivery.
- [ ] The admin host is HTTPS-only and `data/` (or external storage) is persistent and backed up.
- [ ] `data/clients.json` is private, persistent and backed up securely; it contains client email addresses and password hashes.
- [ ] `data/employees.json` is private, persistent and backed up securely when employee accounts use local JSON storage.
- [ ] Every published client site has the intended hostname in **Admin → Site → Settings**.
- [ ] Each site has the correct plan; Starter sites intentionally have no custom domain, GEO answers or off-page tracker.
- [ ] The required CTA band is enabled and its primary link works.
- [ ] Social profiles are the ones the client controls.
- [ ] The SEO report has no unresolved high-severity findings.
- [ ] `data/inbox/` is writable on persistent storage, or form delivery has been adapted.
- [ ] Search Console and Bing verification tokens are set.
- [ ] Images are licensed and compressed.
- [ ] Privacy policy and cookie/consent requirements are handled for your jurisdiction.
- [ ] The operator has signed off the address, hours, phone, menu and booking links.

---

## 3. Environment variables

Set these in the hosting provider's dashboard for **Production**, **Preview** and **Development** as appropriate.

| Variable | Production example | Required |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://locations.example.com` | yes |
| `NEXT_PUBLIC_SITE_NAME` | `SPINUP Locations` | recommended |
| `NEXT_PUBLIC_GA_ID` | `G-XXXXXXXXXX` | optional |
| `NEXT_PUBLIC_DEMO_MODE` | `false` | recommended |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | token | optional |
| `NEXT_PUBLIC_BING_SITE_VERIFICATION` | token | optional |
| `NEXT_PUBLIC_PLATFORM_EMAIL` | `hello@yourdomain.com` | recommended |
| `ADMIN_PASSWORD` | long random password | yes for admin |
| `ADMIN_SESSION_SECRET` | long random string | yes for admin |
| `ADMIN_RECOVERY_CODE` | long random string | yes for admin password reset |
| `CLIENT_SESSION_SECRET` | separate long random string | yes for client logins |
| `EMPLOYEE_SESSION_SECRET` | separate long random string | yes for employee logins |
| `SMTP_HOST` | `smtp.example.com` | yes to email client credentials |
| `SMTP_PORT` | `587` | yes to email client credentials |
| `SMTP_SECURE` | `false` on 587; `true` on 465 | recommended |
| `SMTP_USER` / `SMTP_PASSWORD` | provider credentials | if required by SMTP relay |
| `SMTP_FROM` | `SPINUP Reports <reports@example.com>` | yes to email client credentials |
| `OPENAI_API_KEY` | `sk-…` | optional; enables AI SEO drafts |
| `OPENAI_SEO_MODEL` | `gpt-4.1-mini` | optional; defaults to `gpt-4.1-mini` |

`OPENAI_API_KEY` is server-only. Never prefix it with `NEXT_PUBLIC_`. Without it, SEO suggestions fall back to clearly labelled local drafts.

**Important:** changing `NEXT_PUBLIC_*` values requires a new build. They are inlined into client HTML and cannot be changed by restarting the server alone.

---

## 4. Option A — Vercel (read-only)

1. Push the project to a Git repository.
2. In Vercel, **Add New → Project** and import the repository.
3. Framework preset: **Next.js**.
4. Build command: `npm run build`.
5. Install command: `npm ci` (or `npm install` if no lockfile is committed).
6. Output directory: leave default (`.next`).
7. Set the environment variables from section 3 for **Production**.
8. Set the project's Node.js version to **24.x** (Project → Settings → General → Node.js Version). The data scripts and Next.js 16 require Node 24+.
9. Deploy.
10. Add the custom domain in **Settings → Domains**, then update DNS as instructed.

Vercel handles HTTPS, CDN caching, image optimisation and atomic rollbacks.

### Admin writes and uploads on serverless

Vercel's runtime filesystem is ephemeral and read-only outside `/tmp`. The admin panel writes `data/sites.json`, `data/themes.json` and `public/uploads/`, so **it cannot save content on a standard Vercel deployment**.

Choose one:

1. **Self-hosted Node** (section 5) with a persistent volume for `data/` and `public/uploads/`. Simplest for a single-operator admin.
2. **Persistent storage adapter** — replace the file writes in `lib/sites/store.ts` and `uploadMediaAction` with a database/object store. The page rendering layer is unchanged.
3. **Edit locally and deploy** — use the admin panel on a local or staging copy, commit `data/` and uploads, then deploy. Content changes require a redeploy.

The public site and the location directory work normally on Vercel; only admin write paths need persistent storage.

### Preview deployments

Preview URLs are intentionally not canonical. Because `NEXT_PUBLIC_SITE_URL` is fixed at build time, preview builds would emit production canonicals unless you override the variable per environment. For realistic staging, create a separate Vercel project with a staging domain and `NEXT_PUBLIC_SITE_URL` set to that domain.

### Caching

`next.config.ts` already sets:

- `Cache-Control: public, max-age=31536000, immutable` for `/images/*`
- security headers on all routes
- `poweredByHeader: false`
- AVIF/WebP negotiation and a 60-day minimum image cache TTL

Do not add a separate long-lived cache rule for HTML unless you also implement invalidation. Pages change when the database changes and a new build is deployed.

---

## 5. Option B — Node.js server

### Requirements

- Node.js 24+
- npm
- A reverse proxy with TLS (Caddy, nginx, or a platform load balancer)
- A process manager (systemd, PM2, or the platform supervisor)

### Build and run

```bash
npm ci
npm run validate:data
npm run build
NEXT_PUBLIC_SITE_URL=https://locations.example.com npm run start
```

`next start` listens on port 3000 by default. Put it behind the reverse proxy and forward the public host.

Do not use `next export` / `output: "export"` with this project: the default Next image optimiser and dynamic 404 handling expect a server.

### systemd example

```ini
[Unit]
Description=SPINUP location platform
After=network.target

[Service]
Type=simple
WorkingDirectory=/srv/spinup-location-platform
EnvironmentFile=/srv/spinup-location-platform/.env.production
ExecStart=/usr/bin/npm run start
Restart=always
RestartSec=5
User=www-data
Group=www-data

[Install]
WantedBy=multi-user.target
```

`.env.production`:

```bash
NEXT_PUBLIC_SITE_URL=https://locations.example.com
NEXT_PUBLIC_SITE_NAME=SPINUP Locations
NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX
NEXT_PUBLIC_DEMO_MODE=false
NEXT_PUBLIC_PLATFORM_EMAIL=hello@yourdomain.com
ADMIN_PASSWORD=replace-with-a-long-random-password
ADMIN_SESSION_SECRET=replace-with-a-long-random-string
ADMIN_RECOVERY_CODE=replace-with-a-different-long-random-string
```

`ADMIN_RECOVERY_CODE` unlocks the self-service reset at `/admin/forgot`. The reset writes `data/admin-auth.json`; keep `data/` on persistent storage or the change is lost on redeploy.

Remember to rebuild after changing any `NEXT_PUBLIC_*` value.

### Reverse proxy notes

- Terminate TLS at the proxy and forward `X-Forwarded-Proto: https`.
- Preserve the `Host` header.
- Do not strip the security headers set by Next.js.
- Cache `/_next/static/*` and `/images/*` aggressively; do not cache HTML indefinitely.
- Set a request body limit only if you add forms later.

---

## 6. Domain and canonical URL

1. Choose one hostname: `locations.example.com` or `example.com` (not both).
2. Redirect the other hostname permanently to the canonical host.
3. Set `NEXT_PUBLIC_SITE_URL` to the canonical host.
4. Rebuild and redeploy.
5. Confirm `<link rel="canonical">` on the homepage, directory and every venue page uses that host.

Do not launch with `http://localhost:3000` in production metadata.

### Client site domains

Each client site can have its own mapped hostname. `proxy.ts` reads the mapping from `data/sites.json` at request time.

1. Add the domain in **Admin → Site → Settings** and set the site to **Published**.
2. Confirm the hostname is listed in the site editor.
3. Add the same domain in the hosting provider (Vercel → Domains, or the reverse proxy and DNS).
4. Configure DNS and wait for HTTPS.
5. Confirm `/`, an inner page, `/sitemap.xml` and `/robots.txt` on the client host.

Routing details: [MULTI-SITE.md](MULTI-SITE.md).

---

## 7. Search engines

### Google Search Console

1. Add the domain property or URL-prefix property.
2. Verify with the DNS TXT record or the `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` token.
3. Submit `https://your-domain/sitemap.xml`.
4. Use **URL Inspection** on the homepage and each venue; request indexing.
5. Check **Page indexing** after 48–72 hours.

### Bing Webmaster Tools

1. Add the site.
2. Verify with the `NEXT_PUBLIC_BING_SITE_VERIFICATION` token or import from Google Search Console.
3. Submit the sitemap.

### Rich results

Run each venue URL through the [Rich Results Test](https://search.google.com/test/rich-results). Expected entities:

- `Restaurant`, `BarOrPub`, `CafeOrCoffeeShop` or `LocalBusiness`
- `BreadcrumbList`
- `FAQPage`
- `WebSite`

Do not expect `Review` or `AggregateRating`; they are intentionally not emitted.

### Page experience

Run PageSpeed Insights on the production URL. Lighthouse in this repository measured Accessibility, Best Practices and SEO at 100 on the Green Room demo. Performance should be re-measured against the live CDN.

---

## 8. Post-deploy smoke test

Replace the hostname and run:

```powershell
$base = "https://locations.example.com"
$paths = @(
  "/",
  "/locations",
  "/locations/miami/wynwood/the-green-room",
  "/sites/the-green-room",
  "/sitemap.xml",
  "/robots.txt",
  "/admin/login",
  "/locations/miami/wynwood/not-a-real-place"
)
foreach ($path in $paths) {
  try {
    $r = Invoke-WebRequest -Uri "$base$path" -UseBasicParsing -MaximumRedirection 0
    "{0} {1}" -f $r.StatusCode, $path
  } catch {
    "{0} {1}" -f $_.Exception.Response.StatusCode.value__, $path
  }
}
```

Expected:

| Path | Status |
| --- | --- |
| `/` | 200 |
| `/locations` | 200 |
| valid venue | 200 |
| `/sites/the-green-room` | 200, preview of the client site |
| `/sitemap.xml` | 200, contains only published routes |
| `/robots.txt` | 200, points to the sitemap and host |
| `/admin/login` | 200 |
| `/admin` without a session | 307 to `/admin/login` |
| unknown venue | 404, `noindex` |

On a client domain, check the same paths against that host and confirm the canonical host matches.

Also check:

- [ ] Page source contains the correct canonical host.
- [ ] Open Graph image resolves over HTTPS.
- [ ] JSON-LD parses without errors.
- [ ] Phone, email, reservation and map links work.
- [ ] Images load from the CDN.
- [ ] The mobile menu opens, traps focus and closes with Escape.
- [ ] No console errors.
- [ ] GA4 receives a page view and a test event (if configured).

---

## 9. Updating content after launch

### Edit a client site

Use **Admin → Sites**. Tenant edits and domain changes apply on the next request without a rebuild on a persistent Node server.

To move content between environments, commit `data/sites.json`, `data/themes.json` and any uploaded images.

### Add or edit a platform venue

```bash
npm run onboard -- --file venue.json --replace
npm run validate:data
npm run build
```

Commit the JSON and images, push, and let the host build. A static deployment replaces the previous build atomically.

### Emergency corrections

For wrong hours, a closure or a broken booking link, edit the record, validate, build and deploy immediately. Do not wait for a scheduled content window if the information could send a guest to a closed door.

### SEO report after launch

Open **Admin → Site → SEO report** after publishing. Download the CSV or print the report for the client handover. The page scores and findings are generated from the saved record; they are not ranking or traffic predictions.

Record verified off-page work in the same tab: Google Business Profile, citations, backlinks, social profiles, review profiles, content/PR and directories. Only add listings and links that have been checked. Growth and above include the off-page tracker; Starter returns the on-page report only.

Re-run the report after changes and check for unresolved high-severity items before closing a launch.

### Backups

`npm run onboard` writes a timestamped copy of the previous database to `data/.backups/` before changing it. Every admin panel write does the same for `sites.json` and `themes.json`. That directory is git-ignored. Keep repository history as the durable backup, and export the live JSON before major edits.

On a persistent server, also back up `public/uploads/` and `data/inbox/` alongside `data/`. Treat inbox files as personal data: restrict access, retain only as long as needed and delete on request.

---

## 10. Rollback

### Vercel

Open **Deployments**, select the last known-good production deployment, and choose **Promote to Production** (or **Rollback**). This is instant and does not require a rebuild.

### Node

1. Check out the previous commit or restore the previous build artefact.
2. Reinstall if dependencies changed.
3. Rebuild if source changed.
4. Restart the service.
5. Re-run the smoke test.

Database-only rollback: restore a `data/.backups/*.json` file to `data/locations.json`, `data/sites.json` or `data/themes.json`, then rebuild. Restore `public/uploads/` from the same point if images changed.

---

## 11. Monitoring and maintenance

- Uptime monitor on `/` and `/locations`.
- Search Console alerts for coverage and manual actions.
- Weekly check of 404s in analytics and server logs.
- Monthly content verification, with `last_verified_at` updated.
- Dependency review monthly; Next.js 16 and React 19 move quickly.
- Re-run `npm run validate:data` and `npm run build` before every release.
- Keep Node 24+ on the host and in CI.

---

## 12. Security notes

- Security headers are configured in `next.config.ts`.
- HSTS assumes HTTPS is correctly terminated. Do not enable it on a host that is not fully HTTPS.
- All business content is treated as data; no untrusted HTML is rendered.
- JSON-LD is escaped before injection.
- No secrets belong in `NEXT_PUBLIC_*` variables.
- `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` are server-only. Never prefix them with `NEXT_PUBLIC_`.
- The admin cookie is `HttpOnly`, `SameSite=Lax` and `Secure` in production, with a 12-hour lifetime.
- `/admin` is protected on every server action, not only at the page level.
- Visitor forms use validation, a honeypot/rate check and per-site inbox isolation; review submissions for spam and add a proxy-level rate limit on public form posts if needed.
- Restrict admin access further at the proxy/CDN layer if the host is public.
- Uploaded SVGs can contain active content. Only enable SVG uploads for trusted operators, or disable them in `ALLOWED_UPLOADS`.
- The map embed is a third-party iframe; review your cookie/consent posture.
- Add a privacy policy and, where required, a consent banner before loading GA4.

## Client accounts on Vercel

Connect a PostgreSQL database to the project in Vercel Storage. Use a dedicated production database and a separate one for previews. Supply the pooled connection string as a server-only DATABASE_URL (preferred) or POSTGRES_URL. Set CLIENT_SESSION_SECRET and, when employees are enabled, EMPLOYEE_SESSION_SECRET to independent random secrets and redeploy. The database role needs permission to create the spinup_private schema and its clients and employees tables on first use. Keep this schema private. Use the database provider's backup facilities.

The new client form supports manual activation without SMTP. Select manual delivery and share credentials privately. Email delivery requires SMTP_HOST, SMTP_PORT, SMTP_FROM, credentials where required, and the actual public NEXT_PUBLIC_SITE_URL. Failed delivery leaves the account pending.

A configured database takes precedence over local client JSON. Existing local accounts are not automatically imported. With neither URL, local development keeps using JSON and Vercel rejects client writes. PostgreSQL also stores employees, site and theme documents, lead inboxes and the site's export history. Media files and admin password resets still need writable storage. See the [migration and export notes](IMPLEMENTATION.md) for manual setup, platform limitations and the independent CMS storage model.

To test against a disposable local PostgreSQL database, set DATABASE_URL to a local connection string using the postgres user at 127.0.0.1 and run `node --conditions=react-server --import tsx scripts/test-client-postgres.mjs`. Use Node 24.
