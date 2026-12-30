// Keyword rank tracking tests (free Google Search Console client).
// Run with: npm run test:rank (the --conditions=react-server flag in the npm
// script lets "server-only" imports resolve in Node.)
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { buildServiceAccountJwt, getServiceAccount, gscConfigured } from "../lib/rank/gsc.ts";
import { deriveGscProperty, rowsToSnapshots, topQueries, updateRankData, readRankData, syncSiteRankings } from "../lib/sites/rank-history.ts";

// Ensure no service-account env leaks into the gscConfigured checks.
delete process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
delete process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
delete process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
assert.equal(gscConfigured(), false);

// Service account env parsing (split PEM form uses literal \n escapes).
process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = "svc@proj.iam.gserviceaccount.com";
process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY = "-----BEGIN PRIVATE KEY-----\\nMIIB\\n-----END PRIVATE KEY-----\\n";
let sa = getServiceAccount();
assert.ok(sa, "split env vars parse");
assert.equal(sa.email, "svc@proj.iam.gserviceaccount.com");
assert.ok(sa.privateKey.includes("\n"));
assert.equal(gscConfigured(), true);
delete process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
delete process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;

// Single-line JSON form.
process.env.GOOGLE_SERVICE_ACCOUNT_JSON = JSON.stringify({ client_email: "json@proj.iam.gserviceaccount.com", private_key: "key" });
sa = getServiceAccount();
assert.ok(sa, "json env parses");
assert.equal(sa.email, "json@proj.iam.gserviceaccount.com");
delete process.env.GOOGLE_SERVICE_ACCOUNT_JSON;

// JWT structure and signature.
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const pem = privateKey.export({ type: "pkcs8", format: "pem" });
const jwt = buildServiceAccountJwt({ email: "svc@proj.iam.gserviceaccount.com", privateKey: pem }, 1700000000);
const parts = jwt.split(".");
assert.equal(parts.length, 3);
const header = JSON.parse(Buffer.from(parts[0], "base64url").toString());
assert.equal(header.alg, "RS256");
assert.equal(header.typ, "JWT");
const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString());
assert.equal(claims.iss, "svc@proj.iam.gserviceaccount.com");
assert.ok(claims.scope.includes("webmasters.readonly"));
assert.equal(claims.aud, "https://oauth2.googleapis.com/token");
assert.equal(claims.exp, 1700000000 + 3600);
const verified = crypto.verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), publicKey, Buffer.from(parts[2], "base64url"));
assert.equal(verified, true);
const tampered = crypto.verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}x`), publicKey, Buffer.from(parts[2], "base64url"));
assert.equal(tampered, false);

// Property derivation.
assert.equal(deriveGscProperty({ domains: ["www.Venue.com"] }), "sc-domain:venue.com");
assert.equal(deriveGscProperty({ domains: ["venue.com"], gscProperty: "https://venue.com/" }), "https://venue.com/");
assert.equal(deriveGscProperty({ domains: [] }), null);

// Rows -> snapshots: matching, rounding.
const keywords = [
  { id: "k1", keyword: "Rooftop Bar Miami", pageUrl: "https://venue.com/", source: "manual", createdAt: "" },
  { id: "k2", keyword: "cocktails wynwood", source: "gsc", createdAt: "" },
];
const rows = [
  { keys: ["rooftop bar miami", "https://venue.com/", "2026-12-28"], clicks: 40.6, impressions: 900.2, position: 4.26 },
  { keys: ["Cocktails Wynwood", "https://venue.com/menu", "2026-12-29"], clicks: 3, impressions: 100, position: 18.9 },
  { keys: ["unrelated query", "https://venue.com/", "2026-12-29"], clicks: 0, impressions: 5, position: 87 },
];
const snaps = rowsToSnapshots(rows, keywords);
assert.equal(snaps.length, 3);
assert.equal(snaps[0].keywordId, "k1");
assert.equal(snaps[0].position, 4.3);
assert.equal(snaps[0].clicks, 41);
assert.equal(snaps[1].keywordId, "k2");
assert.equal(snaps[1].position, 18.9);
assert.equal(snaps[2].keywordId, null);

// Top queries by impressions.
const qrows = [
  { keys: ["alpha", "https://a/", "2026-12-28"], clicks: 1, impressions: 900, position: 5 },
  { keys: ["alpha", "https://b/", "2026-12-29"], clicks: 1, impressions: 1100, position: 4 },
  { keys: ["beta", "https://b/", "2026-12-29"], clicks: 1, impressions: 500, position: 6 },
];
const top = topQueries(qrows);
assert.equal(top.length, 2);
assert.equal(top[0].query, "alpha");
assert.equal(top[0].impressions, 2000);
assert.equal(top[0].page, "https://b/");
assert.equal(top[1].query, "beta");
assert.equal(topQueries(qrows, 1).length, 1);

// Sync without configuration returns a structured error (no throw).
const unsynced = await syncSiteRankings({ id: "rank_test_site", domains: ["venue.com"], pages: [], business: {} });
assert.equal(unsynced.ok, false);
assert.match(unsynced.error, /not configured/i);

// Keyword storage roundtrip (file store, cleaned up afterwards).
const siteId = "rank_test_site";
const file = path.join(process.cwd(), "data", "rank", `${siteId}.json`);
await updateRankData(siteId, (d) => ({
  ...d,
  keywords: [...d.keywords, { id: "k1", keyword: "alpha", source: "manual", createdAt: "2026-01-01T00:00:00Z" }],
}));
const stored = await readRankData(siteId);
assert.equal(stored.keywords.length, 1);
assert.equal(stored.keywords[0].keyword, "alpha");
fs.rmSync(file, { force: true });

console.log("Rank tracking checks passed");
