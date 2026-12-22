# Multi-site platform

This repository is both a location SEO template **and** a small multi-tenant site platform. A single Next.js deployment can serve the public SPINUP demo platform, an unlimited number of client preview sites and one custom domain per client.

There is no external database. Client sites live in `data/sites.json`, themes in `data/themes.json`, and the original location directory in `data/locations.json`.

---

## 1. Two kinds of pages

| Surface | Route | Purpose |
| --- | --- | --- |
| Platform marketing + directory | `/`, `/locations`, `/locations/[city]/[neighbourhood]/[slug]` | The SPINUP demo platform and the original static location pages |
| Tenant previews | `/sites/[site]`, `/sites/[site]/[page]` | Every client site, editable via the admin panel |
| Tenant sitemap | `/sites/[site]/sitemap.xml` | Per-site sitemap |
| Tenant robots | `/sites/[site]/robots.txt` | Per-site crawl rules |
| Custom domain | `https://client.example/` and page paths | A published client site rewritten to its preview route |

`/locations` remains the legacy/static directory. New client work should use **Sites** in the admin panel, not new entries in `data/locations.json`.

---

## 2. Data model

```json
{
  "updated_at": "2026-12-12T00:00:00.000Z",
  "sites": [
    {
      "id": "site_abc123",
      "slug": "the-green-room",
      "clientName": "The Green Room",
      "status": "published",
      "themeId": "grove-editorial",
      "domains": ["thegreenroom.example"],
      "business": { "...": "..." },
      "pages": [
        {
          "id": "page_home",
          "title": "Home",
          "slug": "home",
          "seoTitle": "The Green Room — Cocktail Bar in Wynwood",
          "seoDescription": "…",
          "showInNav": true,
          "sections": [{ "type": "hero", "...": "..." }]
        }
      ],
      "seo": { "title": "…", "description": "…", "ogImage": "/images/…" },
      "notes": "",
      "createdAt": "…",
      "updatedAt": "…",
      "publishedAt": "… or null"
    }
  ]
}
```

- A site owns its pages, business facts, images, theme reference and domains.
- `slug` is the preview identifier and must be unique.
- `domains` is the list of hostnames that resolve to the site. The first entry is used for canonical URLs once published.
- `status` is `draft`, `published` or `archived`.
- `themeId` references `data/themes.json`; an unknown theme falls back to the first theme.

The persisted JSON is validated on every read by `lib/sites/schema.ts`. Invalid JSON throws a descriptive error rather than rendering a broken site.

---

## 3. Preview routing

`app/sites/[site]/layout.tsx` loads the site, its theme and the base path.

```
/sites/<slug>            → home page (page slug "home")
/sites/<slug>/<page>     → any other page slug
```

- Draft, published and archived sites all render in preview.
- Unknown slugs return the branded 404.
- `basePath` is `/sites/<slug>` on the platform host and `""` on a mapped custom domain, so internal navigation and assets resolve correctly in both contexts.
- Draft and archived previews are public by link but request no indexing. Published previews point to the canonical URL below.

### Preview canonical policy

- Draft and archived sites always canonicalise to the preview URL and emit `noindex, nofollow`.
- Published sites canonicalise to `https://<first domain>` when a domain is mapped; otherwise they stay on the preview URL.
- The rule lives in `siteBaseUrl()` in `lib/sites/store.ts` so metadata, sitemap and robots cannot disagree.

---

## 4. Custom-domain routing

`proxy.ts` (the Next.js 16 middleware equivalent) maps hosts to sites.

1. The request host is read from `x-forwarded-host` or `host`.
2. It is normalised: lowercase, port removed, leading `www.` removed, trailing dot removed.
3. The server reads the current site records and only routes **published** matches.
4. Reserved paths are skipped: `/_next`, `/images`, `/uploads`, `/admin`, `/api`, `/sites`, `/locations`, `/.well-known`.
5. `/sitemap.xml` rewrites to `/sites/<slug>/sitemap.xml`.
6. `/robots.txt` rewrites to `/sites/<slug>/robots.txt`.
7. `/` rewrites to `/sites/<slug>`; any other path rewrites to `/sites/<slug>/<path>`.
8. A response header `x-spinup-site: <slug>` makes debugging easier.

On a persistent Node deployment, mapping changes apply on the next request. Configure your proxy to preserve Host, overwrite forwarded host headers and avoid caching HTML across hosts.

### www and apex

- Map the exact hostname you want to serve. `www.example.com` and `example.com` are different hosts.
- Normalisation strips `www.`, so either form resolves to the same site once one is mapped.
- Redirect the non-canonical host at DNS/proxy level so search engines see one URL.
- Canonical tags use the first mapped domain, so list the preferred host first.

---

## 5. Publishing and indexing

| Status | Preview | Custom domain | Canonical | Robots |
| --- | --- | --- | --- | --- |
| Draft | 200 at `/sites/<slug>` | Not routed | Preview URL | `noindex, nofollow` |
| Published | 200 at `/sites/<slug>` | Routed immediately | First mapped domain, else preview | `index, follow` |
| Archived | 200 at `/sites/<slug>` | Not routed | Preview URL | `noindex, nofollow` |

Each tenant site emits:

- title, description, canonical, Open Graph and Twitter metadata;
- JSON-LD for the business type, breadcrumbs, FAQs and WebSite;
- `sitemap.xml` containing only its own pages;
- `robots.txt` with its own sitemap URL and host.

The tenant sitemap lists every page on the site when it is published; draft and archived sites return an empty `urlset` with `noindex`.

### Adding a domain: full sequence

1. In **Admin → Site → Settings**, set status to **Published** and add the hostname.
2. Save and confirm the conflict check passed.
3. Confirm the new domain is listed in the site editor.
4. Add the domain in the hosting provider (Vercel → Domains, or the reverse proxy).
5. Create the DNS record requested by the provider.
6. Wait for HTTPS to be issued.
7. Check `/`, one inner page, `/sitemap.xml` and `/robots.txt` on the new host.
8. Submit `https://<domain>/sitemap.xml` in Search Console.

### Removing a domain

1. Remove it from the site's mapped hostnames and save.
2. Confirm the former domain no longer serves the client site.
3. Remove the domain from the hosting provider and DNS if it is no longer used.

Unmapped hosts fall through to the platform. Remove unused hosts at the reverse proxy.

---

## 6. Themes across sites

- A theme is shared by every site that references it.
- Editing a custom theme updates all of those sites immediately after revalidation.
- Built-in themes are editable; duplicate one per client for independent changes.
- Theme tokens become CSS custom properties on the tenant wrapper (`.tenant-site`), so one stylesheet serves every design.
- Layout, hero and button variants are driven by `data-layout`, `data-hero` and `data-buttons` attributes.

See [ADMIN.md](ADMIN.md) for the theme editor.

---

## 7. Seeding and resetting demo data

```bash
# Create data/themes.json and data/sites.json if they do not exist
npm run seed:sites

# Overwrite both files (writes a backup first)
npm run seed:sites -- --force
```

The seed script builds three demo sites from `data/locations.json`:

- The Green Room → `greenroom.localhost`
- Palma Coffee → `palma.localhost`
- Casa Naranja → `casa.localhost`

It seeds 24 built-in themes including [12 industry designs](ADMIN.md#us-industry-designs). Run `npm run seed:sites -- --add-themes` to add missing presets without replacing existing themes or sites.

The `.localhost` hostnames are intentionally non-public. They are useful for local Host-header tests:

```powershell
curl.exe -H "Host: greenroom.localhost" http://127.0.0.1:3000/
```

---

## 8. Backup, rollback and operations

- Every admin write backs up the previous JSON to `data/.backups/`.
- Restore by copying a backup over `data/sites.json` or `data/themes.json`, then rebuild.
- Keep `data/` in version control and review content diffs before deploying.
- Use one app instance per JSON store. Multiple writers on separate processes can lose updates.
- On Vercel/serverless, the repository filesystem is read-only at runtime. Admin writes and uploads require a persistent volume, a self-hosted Node server, or a storage adapter.

### Scaling path

The domain types and store functions are the seam. To move to a database:

1. Replace `readSites`, `readThemes`, `upsertSite`, `updateSite` and media listing with a database adapter.
2. Keep the same `Site`, `SitePage` and `Theme` types.
3. Back `findSiteByDomain` with an indexed lookup.

The rendering layer does not need to change.

---

## 9. Security checklist

- [ ] `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` and `ADMIN_RECOVERY_CODE` are long, unique and set in production.
- [ ] `/admin` is HTTPS-only in production (the cookie is `Secure`).
- [ ] `data/admin-auth.json` (if a password was reset) is on persistent storage and excluded from Git.
- [ ] Only published sites have domains mapped.
- [ ] Draft previews are not linked publicly and remain `noindex`.
- [ ] Uploaded files are treated as untrusted content; SVG uploads are only enabled for trusted operators.
- [ ] The hosting filesystem is persistent and backed up, or storage is external.
- [ ] Domain mappings are reviewed before each deploy.
