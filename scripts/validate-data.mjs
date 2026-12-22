#!/usr/bin/env node
/**
 * Validate the location database before a build or deployment.
 *
 *   npm run validate:data
 *
 * The script uses the exact Zod schema the application uses at runtime, then
 * adds filesystem and editorial checks that a schema cannot express.
 *
 * Requires Node 22.18+ (native TypeScript type stripping) because it imports
 * lib/schema.ts directly. The project's documented runtime is Node 24+.
 */

import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { databaseSchema } from "../lib/schema.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const databasePath = path.join(root, "data", "locations.json");

const errors = [];
const warnings = [];
const notes = [];

function fail(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

function note(message) {
  notes.push(message);
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function readJson(file) {
  let source;
  try {
    source = await readFile(file, "utf8");
  } catch (error) {
    fail(`Cannot read ${path.relative(root, file)}: ${error.message}`);
    return null;
  }

  try {
    return JSON.parse(source);
  } catch (error) {
    fail(`Invalid JSON in ${path.relative(root, file)}: ${error.message}`);
    return null;
  }
}

async function checkImageFile(src, locationName, label) {
  if (!src.startsWith("/images/")) return;

  const file = path.join(root, "public", src.replace(/^\//, ""));

  try {
    const stats = await stat(file);
    if (!stats.isFile()) {
      fail(`${locationName}: ${label} image is not a file: public${src}`);
      return;
    }
    if (stats.size < 5 * 1024) {
      warn(
        `${locationName}: ${label} image is only ${formatBytes(stats.size)}; check it is not a placeholder.`,
      );
    }
  } catch {
    fail(`${locationName}: ${label} image does not exist: public${src}`);
  }
}

function isExampleUrl(value) {
  return typeof value === "string" && /(^|\/\/|@)[^/\s]*\.example(\/|$|:)/.test(value);
}

async function main() {
  const raw = await readJson(databasePath);
  if (!raw) return finish();

  const parsed = databaseSchema.safeParse(raw);

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      fail(`${issue.path.join(".") || "database"}: ${issue.message}`);
    }
    return finish();
  }

  const database = parsed.data;
  const published = database.locations.filter((entry) => entry.status === "published");
  const drafts = database.locations.filter((entry) => entry.status === "draft");

  if (published.length === 0) {
    fail("The database has no published locations, so the site would ship an empty directory.");
  }

  const imageOwners = new Map();

  for (const location of database.locations) {
    const label = `${location.business_name} (${location.business_id})`;
    const seen = new Set();

    await checkImageFile(location.primary_image, label, "primary");
    await checkImageFile(location.seo.og_image, label, "Open Graph");

    for (const image of location.images) {
      await checkImageFile(image.src, label, `gallery "${image.caption}"`);

      if (seen.has(image.src)) {
        warn(`${label}: gallery image ${image.src} is used more than once.`);
      }
      seen.add(image.src);

      const existing = imageOwners.get(image.src);
      if (existing && existing !== label) {
        note(`${image.src} is shared by ${existing} and ${label}.`);
      } else {
        imageOwners.set(image.src, label);
      }
    }

    const expectedPath = `/locations/${location.city_slug}/${location.neighbourhood_slug}/${location.slug}`;
    if (location.seo.canonical_path !== expectedPath) {
      fail(`${label}: canonical path should be ${expectedPath}`);
    }

    if (location.status === "published" && location.seo.robots === "noindex,nofollow") {
      warn(`${label}: is published but set to noindex,nofollow.`);
    }

    if (location.status === "draft") {
      note(`${label}: draft, excluded from the sitemap and directory.`);
    }

    if (location.featured && location.status !== "published") {
      warn(`${label}: a draft is marked as featured; it will not appear.`);
    }

    const demoFields = [
      ["email", location.email],
      ["website_url", location.website_url],
      ["reservation_url", location.reservation_url],
      ["menu_url", location.menu_url],
      ["google_maps_url", location.google_maps_url],
      ["apple_maps_url", location.apple_maps_url],
      ...location.social_profiles.map((profile) => [`social ${profile.platform}`, profile.url]),
      ...location.reviews.links.map((link) => [`review ${link.platform}`, link.url]),
    ];

    for (const [field, value] of demoFields) {
      if (isExampleUrl(value)) {
        note(`${label}: ${field} uses the reserved .example domain and must be replaced before launch.`);
      }
    }

    if (!location.google_place_id) {
      note(`${label}: no Google Place ID. Directions still work from coordinates; add one when verified.`);
    }

    if (location.reviews.testimonials.length === 0) {
      note(`${label}: no testimonials. No Review/AggregateRating JSON-LD is generated, as required.`);
    }
  }

  if (!database.locations.some((entry) => entry.featured && entry.status === "published")) {
    warn("No published location is marked featured; the homepage collage falls back to the first record.");
  }

  note(
    `${published.length} published, ${drafts.length} draft. ${database.locations.length} total record(s).`,
  );

  return finish();
}

function finish() {
  console.log("SPINUP location database validation\n");

  for (const entry of notes) console.log(`  note    ${entry}`);

  for (const entry of warnings) console.log(`  warn    ${entry}`);

  if (errors.length > 0) {
    console.log("");
    for (const entry of errors) console.log(`  error   ${entry}`);
    console.log(`\nDatabase is invalid: ${errors.length} error(s), ${warnings.length} warning(s).`);
    process.exitCode = 1;
    return;
  }

  console.log(`\nDatabase is valid. ${warnings.length} warning(s).`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
