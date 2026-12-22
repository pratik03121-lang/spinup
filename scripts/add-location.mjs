#!/usr/bin/env node
/**
 * Onboard, replace or remove a location without editing the template.
 *
 *   npm run onboard -- --template > my-venue.json
 *   npm run onboard -- --file my-venue.json
 *   npm run onboard -- --file my-venue.json --dry-run
 *   npm run onboard -- --remove old-business-id
 *
 * The record is validated with the same Zod schema the site uses. The database
 * is only written when the complete dataset is valid.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { databaseSchema, rawLocationSchema } from "../lib/schema.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const databasePath = path.join(root, "data", "locations.json");
const backupDir = path.join(root, "data", ".backups");

const { values: args } = parseArgs({
  allowPositionals: false,
  options: {
    file: { type: "string" },
    template: { type: "boolean", default: false },
    from: { type: "string" },
    remove: { type: "string" },
    replace: { type: "boolean", default: false },
    "dry-run": { type: "boolean", default: false },
    help: { type: "boolean", short: "h", default: false },
  },
});

function usage() {
  console.log(`SPINUP location onboarding

  npm run onboard -- --template [--from <business_id>] > new-location.json
      Print a JSON record to edit. Defaults to cloning the first record.

  npm run onboard -- --file <path> [--replace] [--dry-run]
      Validate and add one record (or a { "locations": [] } file).
      --replace updates an existing business_id instead of failing.

  npm run onboard -- --remove <business_id> [--dry-run]
      Remove a record by ID.

The full database is validated before anything is written.`);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function fail(message) {
  console.error(`\nError: ${message}`);
  process.exitCode = 1;
}

async function loadDatabase() {
  const source = await readFile(databasePath, "utf8");
  const raw = JSON.parse(source);

  const parsed = databaseSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "database"}: ${issue.message}`)
      .join("\n");
    throw new Error(`The current database is already invalid:\n${details}`);
  }

  return { raw, database: parsed.data };
}

function cloneTemplate(database, fromId) {
  const source =
    (fromId && database.locations.find((entry) => entry.business_id === fromId)) ||
    database.locations[0];

  if (!source) throw new Error("The database has no records to clone.");

  const clone = structuredClone(source);

  clone.business_id = "replace-business-id";
  clone.business_name = "Replace Business Name";
  clone.legal_name = "Replace Legal Entity LLC";
  clone.slug = "replace-business-slug";
  clone.city_slug = "replace-city";
  clone.neighbourhood_slug = "replace-neighbourhood";
  clone.status = "draft";
  clone.featured = false;
  clone.last_verified_at = today();
  clone.seo.canonical_path =
    `/locations/${clone.city_slug}/${clone.neighbourhood_slug}/${clone.slug}`;
  clone.seo.robots = "noindex,nofollow";

  return clone;
}

function normaliseRecord(record) {
  const next = structuredClone(record);

  if (
    next &&
    next.seo &&
    typeof next.city_slug === "string" &&
    typeof next.neighbourhood_slug === "string" &&
    typeof next.slug === "string"
  ) {
    const expected = `/locations/${next.city_slug}/${next.neighbourhood_slug}/${next.slug}`;
    if (next.seo.canonical_path !== expected) {
      console.log(`  fixed   canonical_path → ${expected}`);
      next.seo.canonical_path = expected;
    }
  }

  return next;
}

function validateRecord(record, label) {
  const parsed = rawLocationSchema.safeParse(record);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `    ${issue.path.join(".") || "record"}: ${issue.message}`)
      .join("\n");
    throw new Error(`${label} is invalid:\n${details}`);
  }
  return parsed.data;
}

function verifyDatabase(raw) {
  const parsed = databaseSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `    ${issue.path.join(".") || "database"}: ${issue.message}`)
      .join("\n");
    throw new Error(`The combined database is invalid:\n${details}`);
  }
  return parsed.data;
}

function checkPathConflicts(locations) {
  const byId = new Map();
  const byPath = new Map();

  for (const location of locations) {
    if (byId.has(location.business_id)) {
      throw new Error(`Duplicate business_id: ${location.business_id}`);
    }
    byId.set(location.business_id, location);

    const pathKey = location.seo.canonical_path.toLowerCase();
    if (byPath.has(pathKey)) {
      throw new Error(
        `Canonical path ${location.seo.canonical_path} is used by both ${byPath.get(pathKey)} and ${location.business_id}.`,
      );
    }
    byPath.set(pathKey, location.business_id);
  }
}

async function writeDatabase(raw) {
  await mkdir(backupDir, { recursive: true });
  const backupPath = path.join(backupDir, `locations-${timestamp()}.json`);
  await writeFile(backupPath, `${JSON.stringify(raw, null, 2)}\n`, "utf8");

  await writeFile(databasePath, `${JSON.stringify(raw, null, 2)}\n`, "utf8");
  console.log(`  backup  ${path.relative(root, backupPath)}`);
}

async function main() {
  if (args.help) {
    usage();
    return;
  }

  const { raw, database } = await loadDatabase();

  if (args.template) {
    process.stdout.write(`${JSON.stringify(cloneTemplate(database, args.from), null, 2)}\n`);
    return;
  }

  if (args.remove) {
    const index = database.locations.findIndex(
      (entry) => entry.business_id === args.remove,
    );
    if (index === -1) {
      fail(`No location found with business_id "${args.remove}".`);
      return;
    }

    const [removed] = database.locations.splice(index, 1);
    checkPathConflicts(database.locations);
    verifyDatabase({ ...database, updated_at: today() });

    console.log(`Remove ${removed.business_name} (${removed.business_id})`);
    if (!args["dry-run"]) {
      await writeDatabase({ ...database, updated_at: today() });
    }
    console.log(`  ${args["dry-run"] ? "would remove" : "removed"} 1 record`);
    return;
  }

  if (!args.file) {
    usage();
    fail("Pass --file <path>, --template or --remove <business_id>.");
    return;
  }

  const inputPath = path.resolve(process.cwd(), args.file);
  const input = JSON.parse(await readFile(inputPath, "utf8"));
  const records = Array.isArray(input) ? input : Array.isArray(input.locations) ? input.locations : [input];

  if (records.length === 0) {
    fail("The input file contains no records.");
    return;
  }

  const nextLocations = [...database.locations];
  const summary = [];

  for (const [index, record] of records.entries()) {
    const label = record?.business_name
      ? `"${record.business_name}"`
      : `record ${index + 1} in ${path.basename(inputPath)}`;
    const normalised = normaliseRecord(record);
    const validated = validateRecord(normalised, label);

    const existingIndex = nextLocations.findIndex(
      (entry) => entry.business_id === validated.business_id,
    );

    if (existingIndex >= 0) {
      if (!args.replace) {
        throw new Error(
          `${label} uses existing business_id "${validated.business_id}". Pass --replace to update it.`,
        );
      }
      nextLocations[existingIndex] = validated;
      summary.push(`updated ${validated.business_name} (${validated.business_id})`);
    } else {
      nextLocations.push(validated);
      summary.push(`added ${validated.business_name} (${validated.business_id})`);
    }
  }

  checkPathConflicts(nextLocations);

  const nextRaw = { ...database, updated_at: today(), locations: nextLocations };
  const validatedDatabase = verifyDatabase(nextRaw);

  const published = validatedDatabase.locations.filter(
    (entry) => entry.status === "published",
  ).length;

  console.log("SPINUP location onboarding\n");
  for (const line of summary) console.log(`  ${line}`);
  console.log(`  ${published} published location(s) after this change`);

  if (args["dry-run"]) {
    console.log("\nDry run: database not written.");
    return;
  }

  await writeDatabase(nextRaw);
  console.log("\nDatabase written. Run `npm run build` to verify the new page.");
}

main().catch((error) => {
  fail(error.message);
});
