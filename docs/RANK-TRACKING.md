# Keyword rank tracking (free, Google Search Console)

Rankings come from the **official, free Google Search Console API** — average position, clicks and
impressions per query/page, synced daily by cron. No paid API, no scraping.

## One-time setup (about 10 minutes, free Google account required)

### 1. Create a Google Cloud project
1. Go to <https://console.cloud.google.com> and sign in (free).
2. Top bar: project dropdown → **New project** → name it `spinup-rank-tracking` → Create.
3. (Billing is *not* required for the Search Console API — do not enable paid services.)

### 2. Enable the Search Console API
1. In the new project go to **APIs & Services → Library**.
2. Search **“Google Search Console API”** → **Enable**.

### 3. Create the service account + key
1. **APIs & Services → Credentials → Create credentials → Service account**.
   - Name: `spinup-rank-tracker` → Create → on the next screen just click **Done** (no roles needed).
2. Click the new service account → **Keys** tab → **Add key → Create new key → JSON**.
3. Save the downloaded JSON file somewhere safe. **Never commit it and never paste it in chat.**
4. Copy the service account's **email** (looks like
   `spinup-rank-tracker@your-project.iam.gserviceaccount.com`). You'll use it in step 5.

### 4. Put the key in the server environment
Either paste the whole JSON into one env var:

```
GOOGLE_SERVICE_ACCOUNT_JSON={"type":"service_account",...}
```

or split it into `GOOGLE_SERVICE_ACCOUNT_EMAIL` + `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`.
Restart/redeploy after setting env vars. (Locally: `.env.local`.)

### 5. Per client site: grant the service account read access
For each client website:
1. Open <https://search.google.com/search-console> → select the site's property
   (domain property `sc-domain:venue.com` recommended).
2. **Settings → Users and permissions → Add user** → paste the service-account email → **Restricted** → Add.
3. In SPINUP Admin → that site → **SEO report** tab → Rankings panel:
   - Property defaults to `sc-domain:<first mapped domain>`; override if the client uses a URL-prefix property.
   - Click **Test connection** — it must say Connected.
   - Click **Sync now**.

## How it behaves afterwards
- A daily cron (`/api/cron/rank-sync`, secured by `CRON_SECRET`) syncs every connected site.
- Search Console data lags 2–3 days; the panel shows the data date per keyword.
- Syncing auto-adds the site's top ~100 queries as tracked keywords. Add your own target
  keywords manually in the panel — keywords with no impressions yet show “no data yet”.
- Positions are Google's daily average per query/page (not a scraped snapshot of page 1).

## Troubleshooting
- **“not readable yet”** on Test connection: the service-account email has not been added as a
  user on that exact Search Console property (domain vs URL-prefix mismatch is the common cause).
- **Token/key errors**: the JSON in env is truncated or the private key lost its newlines — use the
  single-line `GOOGLE_SERVICE_ACCOUNT_JSON` form.
- **No rows after sync**: the property has no impressions yet (new site) — data appears 2–3 days
  after the site starts getting clicks.
