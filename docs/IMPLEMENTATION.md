# Technology rollout

- [x] 1. Map routes, account flows, storage and theme schemas.
- [x] 2–3. Validate optional JSON and JSONB fields. Require explicit technology and matching active themes for new Growth and Pro selections.
- [x] 4–6. Connect admin, employee and client selections, manual or email delivery, previews, progress and access controls.
- [x] 7. Provide separate WordPress designs and technology-filtered collections.
- [x] 8–9. Include saved edits, page copying and ordering, section visibility, draft review, manual deployment checks and versioned source approval.
- [x] 10. Installable PHP theme, ACF local JSON, import action, native WooCommerce theme support and product CSV.
- [x] 11. Standalone Next.js renderer, independent login, page and section editor, SQLite content, media and leads.
- [x] 12–13. Optional Shopify catalog and cart, provider checkout handoff, restricted on-demand ZIP responses.
- [ ] 14. Complete the external verification and remaining work below before production sign-off.

## Upgrade an existing installation

1. Back up PostgreSQL or the complete private data directory and media. Test with a separate preview database. Use Node 24 and install the locked dependencies on a local disk.
2. Existing records remain valid. New fields are optional and stored in the existing documents. No table reset, ALTER or replacement of the seed files is required. Never force-seed a working installation. Existing native themes without a technology continue as Next.js. A missing tier retains Basic compatibility. Legacy custom plans stay available.
3. Visit **Admin → Themes → Add missing WordPress designs** once in each environment. This creates Studio Slate and Harbor Goods if absent. The WordPress exporter interprets design tokens and imports each page as editable native WordPress blocks, with SEO fields in ACF. The preview shows a design simulation. It does not install WordPress. Use the design editor for industry, availability, tier, technology and export eligibility.
4. Create an unassigned draft under **Sites**. In **Clients** or the employee workspace choose a prepared site, package, technology and theme. Confirm advanced selections. Client requests appear in the admin client list. Only an administrator may migrate an assigned design. Move to draft and use the explicit migration checkbox in Settings. Migrating resets deployment configuration. Recheck pages, layout, CMS and domain settings.
5. PostgreSQL finalizes new accounts and websites in one transaction. Local JSON is intended for a single process. It uses serialized writes and compensating rollback, with no crash-safe multi-file transaction. Avoid running two editors against the same JSON directory. The older schema may strip new keys on write, so restore the matching backup when rolling back.

## Review and delivery

Apply submitted content to the draft first. Review the edited pages and theme. Go to **Sites → Deployment & Export**. Check each source requirement, then approve the current source. Review again after changing content, theme, domains or settings. No connected domain is required for a portable archive. Approval does not install software, change DNS, process payments or publish.

Use **Generate & download source** for a fresh ZIP. Other options produce content, media and guide packages. The manifest identifies the generated revision. The site stores up to 50 generation records. Generation records indicate creation, not confirmation of receipt. The endpoint checks authentication, ownership, approval and origin on each POST. Employees cannot download source. Client access requires the site-specific switch and current approval. All assigned accounts on that site share this permission.

- WordPress requires PHP 8.2+, a database, WordPress and free ACF. Upload the source ZIP as a theme and activate it. On a clean staging installation use **Tools → Import website** once. This explicit action publishes imported WordPress pages. Import skips existing slugs. Set permalinks and review the home page and menu. Tier 2.0 and 3.0 hero photos rotate every five seconds with pause and navigation controls; edit them in the hero image group. Existing JSON-based pages can be converted without overwriting existing page content. Keep theme assets installed. Configure forms and email with your preferred plugin. For Pro, install WooCommerce, run its setup, review products.csv and import draft products. Configure inventory, tax, shipping and payment gateways separately.
- Next.js requires Node 24. Extract, copy .env.example to .env.local, configure SITE_URL and run npm install, npm run build and npm start. For development run npm run dev. Use a persistent private disk for website.sqlite and a single Node instance. Content seeds once. Back up SQLite, public assets and configuration. Growth and Pro include /cms. Generate an independent random CMS_PASSWORD as instructed in the ZIP. Hero photos rotate every five seconds and can be reordered in the CMS; premium-tier sections animate into view. Deploy behind HTTPS and restrict login attempts at the reverse proxy. Uploaded CMS images are converted to WebP and stored in SQLite. Basic uses the same public renderer without the editor.
- React Pro can use an existing Shopify store. Set SHOP_ORIGIN to the HTTPS origin and SHOP_API_VERSION to a supported release. The optional /online-shop displays up to 24 products and 12 variants per product. Shopify manages product detail, stock, account access, orders, fulfillment, tax, email and checkout. See the [Storefront API](https://shopify.dev/docs/api/storefront/latest) and [cart creation reference](https://shopify.dev/docs/api/storefront/latest/mutations/cartCreate). No merchant account or service is purchased by this code.

## Remaining work and operational limits

- [ ] Verify the deployment on the target Vercel project, including persistence across redeployment. PostgreSQL stores history. No persistent ZIP is written. The generator buffers the entries before sending a stream and caps referenced media at 32 MiB. Hosting limits may be lower. Large exports need durable object storage or a separate Node worker.
- [ ] Platform uploads remain filesystem-based. Supply persistent media storage on ephemeral hosts. Export accepts local raster assets only. For older client uploads lacking site ownership, upload again from the assigned portal. Review administrator-shared media licenses and assignments. Content approval hashes paths, not image bytes.
- [ ] Check visual parity with the final client design. WordPress implements a subset of the design tokens and animations. Imported page sections are editable core blocks; SEO fields use free ACF. Hero photos stay bundled in the theme, with no WXR or WordPress media-library sync. Product pricing and media require merchant review.
- [ ] Verify real SMTP, DNS, SSL, backups, publishing and rollback on staging. Provisioning flags are administrator confirmations. A generated archive does not verify external installation. Managed publishing continues to use the existing Next.js renderer.
- [ ] Complete real merchant sandbox and live payment, order, receipt, inventory, return and account tests. No transaction processing has been certified. Confirm gateway and provider costs with the client.
- [ ] Review all breakpoints and legacy client workflows before release. The browser test covered onboarding forms, not a full visual regression suite.

## Validation record

Run npm run validate:data, npm run test:audit, npm run test:export, npm run test:rank, npx tsc --noEmit and npm run build. The export script writes five sample ZIPs to a newly allocated temporary directory. The PostgreSQL test requires an isolated localhost database as described in DEPLOYMENT.md. The rank test needs no credentials; it verifies the service-account JWT signing, env parsing and the pure aggregation helpers.

Local verification used a temporary copy because the Google Drive dependency directory rejected npm writes. All five sample archives were extracted. All three Next.js packages installed and built independently. CMS authentication, image upload, editing and publishing passed locally. The Shopify test used mocked catalog and cart responses. WordPress Playground activated both themes, read imported ACF data and tested WooCommerce product storage. PostgreSQL lifecycle, account finalization, migration and generation passed on disposable local databases. Chrome verified both onboarding forms at 390, 768 and 1280 pixels, admin and approved client downloads, and denials for employees, unrelated clients and anonymous visitors.

## New files

- `app/admin/deployment.ts`
- `app/api/export/[id]/route.ts`
- `app/client/export/[id]/route.ts`
- `app/employee/(workspace)/preview/[id]/page.tsx`
- `app/employee/(workspace)/preview/[id]/site/[[...page]]/page.tsx`
- `components/admin/deployment.tsx`
- `components/design-picker.tsx`
- `components/technology-logos.ts`
- `docs/IMPLEMENTATION.md`
- `lib/client/selection.ts`
- `lib/export/content.ts`
- `lib/export/editor.ts`
- `lib/export/react.ts`
- `lib/export/service.ts`
- `lib/export/shop.ts`
- `lib/export/wordpress.ts`
- `lib/export/zip.ts`
- `lib/sites/deployment.ts`
- `scripts/test-export.mjs`

## Modified files

- `app/admin/(dashboard)/clients/[id]/page.tsx`
- `app/admin/(dashboard)/clients/new/page.tsx`
- `app/admin/(dashboard)/clients/page.tsx`
- `app/admin/(dashboard)/page.tsx`
- `app/admin/(dashboard)/sites/[id]/page.tsx`
- `app/admin/(dashboard)/sites/page.tsx`
- `app/admin/(dashboard)/themes/page.tsx`
- `app/admin/actions.ts`
- `app/admin/client-actions.ts`
- `app/admin/preview/[id]/page.tsx`
- `app/admin/preview/[id]/site/[[...page]]/page.tsx`
- `app/client/(portal)/page.tsx`
- `app/client/actions.ts`
- `app/employee/(workspace)/clients/new/page.tsx`
- `app/employee/(workspace)/clients/page.tsx`
- `app/employee/(workspace)/demos/page.tsx`
- `app/employee/client-actions.ts`
- `app/globals.css`
- `components/admin/client-account-form.tsx`
- `components/admin/client-launch-panel.tsx`
- `components/admin/page-editor.tsx`
- `components/admin/preview-window.tsx`
- `components/admin/site-create-form.tsx`
- `components/admin/site-settings-form.tsx`
- `components/admin/theme-create-form.tsx`
- `components/admin/theme-form.tsx`
- `components/employee/create-client-form.tsx`
- `components/site/tenant-sections.tsx`
- `docs/ADMIN.md`
- `docs/DEPLOYMENT.md`
- `lib/client/postgres.ts`
- `lib/client/schema.ts`
- `lib/client/store.ts`
- `lib/client/types.ts`
- `lib/sites/factory.ts`
- `lib/sites/jsonld.ts`
- `lib/sites/plans.ts`
- `lib/sites/schema.ts`
- `lib/sites/store.ts`
- `lib/sites/theme-sample.ts`
- `lib/sites/types.ts`
- `next.config.ts`
- `package.json`
- `proxy.ts`
