#!/usr/bin/env node
/**
 * Validates every manifest in subjects/ against the rules documented in
 * README.md and schema/subject-manifest.schema.json.
 *
 * Deliberately dependency-free: contributors must never need an install step
 * to find out their JSON is wrong.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const subjectsDir = join(root, "subjects");

const KINDS = ["note", "paper", "video", "resource"];
const STATUSES = ["published", "pending", "rejected"];
const DIFFICULTIES = ["beginner", "intermediate", "advanced"];
const VERIFICATIONS = [
  "pending",
  "link_verified",
  "source_verified",
  "academically_verified",
  "needs_review",
  "broken",
  "archived",
];
const COPYRIGHT = [
  "open_licence",
  "fair_reference",
  "official_link_only",
  "permission_granted",
  "unknown",
];
const LINK_STATUSES = ["unknown", "working", "redirected", "unavailable"];
const INDEXING_STATUSES = [
  "indexable",
  "noindex",
  "temporarily_unavailable",
  "not_eligible",
];

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** The link audit writes a calendar date, not a timestamp. */
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const YEAR_RE = /^\d{4}-\d{2}$/;

const errors = [];
const fail = (where, message) => errors.push(`${where}: ${message}`);
const isText = (v) => typeof v === "string" && v.trim().length > 0;
/**
 * Absolute https, or a root-relative path on the site itself. A relative path
 * resolves against the page origin when the browser loads the manifest, so
 * "/exams/paper.pdf" stays correct without hardcoding the host anywhere.
 */
const isUrl = (v) => typeof v === "string" && (v.startsWith("https://") || v.startsWith("/"));

const files = readdirSync(subjectsDir)
  .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
  .sort();

if (files.length === 0) {
  console.error("subjects/ contains no manifest files.");
  process.exit(1);
}

const resourceSlugs = new Map();
let resourceCount = 0;

for (const file of files) {
  const rel = `subjects/${file}`;
  let data;

  try {
    data = JSON.parse(readFileSync(join(subjectsDir, file), "utf8"));
  } catch (error) {
    fail(rel, `invalid JSON — ${error.message}`);
    continue;
  }

  const expected = file.replace(/\.json$/, "");
  if (data.slug !== expected) {
    fail(rel, `slug "${data.slug}" must match the filename "${expected}"`);
  } else if (!SLUG_RE.test(String(data.slug))) {
    fail(rel, `slug "${data.slug}" must be kebab-case`);
  }

  if (data.schemaVersion !== 1) fail(rel, `"schemaVersion" must be 1`);

  for (const field of ["name", "code", "programme", "description"]) {
    if (!isText(data[field])) fail(rel, `"${field}" must be a non-empty string`);
  }

  if (!Number.isInteger(data.semester) || data.semester < 1) {
    fail(rel, `"semester" must be a positive integer`);
  }
  if (!ISO_RE.test(String(data.updatedAt ?? ""))) {
    fail(rel, `"updatedAt" must be an ISO-8601 UTC timestamp (…Z)`);
  }
  if (data.academicYear != null && !YEAR_RE.test(String(data.academicYear))) {
    fail(rel, `"academicYear" must look like "2026-27"`);
  }
  if (data.syllabusUrl != null && !isUrl(data.syllabusUrl)) {
    fail(rel, `"syllabusUrl" must be an https URL or a site-relative path`);
  }
  if (!UUID_RE.test(String(data.id ?? ""))) {
    fail(rel, `"id" must be a UUID (the D1 subjects.id)`);
  }
  if (typeof data.indexable !== "boolean") {
    fail(rel, `"indexable" must be a boolean`);
  }
  if (!INDEXING_STATUSES.includes(data.indexingStatus)) {
    fail(rel, `"indexingStatus" must be one of: ${INDEXING_STATUSES.join(", ")}`);
  }
  if (!ISO_RE.test(String(data.createdAt ?? ""))) {
    fail(rel, `"createdAt" must be an ISO-8601 UTC timestamp (…Z)`);
  }

  if (!Array.isArray(data.resources)) {
    fail(rel, `"resources" must be an array`);
    continue;
  }

  data.resources.forEach((r, i) => {
    const at = `${rel} → resources[${i}]`;
    resourceCount += 1;

    if (!SLUG_RE.test(String(r?.slug))) {
      fail(at, `"slug" must be kebab-case`);
    } else if (resourceSlugs.has(r.slug)) {
      fail(at, `resource slug "${r.slug}" already used in ${resourceSlugs.get(r.slug)}`);
    } else {
      resourceSlugs.set(r.slug, rel);
    }

    if (!isText(r?.id)) fail(at, `"id" must be a non-empty string`);
    if (r?.syllabusUnitId != null && !isText(r.syllabusUnitId)) {
      fail(at, `"syllabusUnitId" must be a non-empty string or null`);
    }
    if (!LINK_STATUSES.includes(r?.linkStatus)) {
      fail(at, `"linkStatus" must be one of: ${LINK_STATUSES.join(", ")}`);
    }
    for (const field of ["createdAt", "updatedAt"]) {
      if (r?.[field] != null && !ISO_RE.test(String(r[field]))) {
        fail(at, `"${field}" must be an ISO-8601 UTC timestamp (…Z)`);
      }
    }
    // D1 is mixed on purpose: the link audit writes a calendar date, older seed
    // rows carry a full timestamp. The manifest passes the value through
    // unchanged rather than silently truncating it.
    if (
      r?.linkCheckedAt != null &&
      !DATE_RE.test(String(r.linkCheckedAt)) &&
      !ISO_RE.test(String(r.linkCheckedAt))
    ) {
      fail(at, `"linkCheckedAt" must be a calendar date (YYYY-MM-DD) or an ISO-8601 UTC timestamp`);
    }
    if (isText(r?.createdAt) && isText(r?.updatedAt) && r.updatedAt < r.createdAt) {
      fail(at, `"updatedAt" must not precede "createdAt"`);
    }

    if (!KINDS.includes(r?.kind)) fail(at, `"kind" must be one of: ${KINDS.join(", ")}`);
    if (!STATUSES.includes(r?.status)) fail(at, `"status" must be one of: ${STATUSES.join(", ")}`);
    if (!VERIFICATIONS.includes(r?.verification)) fail(at, `"verification" must be one of: ${VERIFICATIONS.join(", ")}`);
    if (!COPYRIGHT.includes(r?.copyrightStatus)) fail(at, `"copyrightStatus" must be one of: ${COPYRIGHT.join(", ")}`);
    if (r?.difficulty != null && !DIFFICULTIES.includes(r.difficulty)) {
      fail(at, `"difficulty" must be one of: ${DIFFICULTIES.join(", ")}`);
    }

    for (const field of ["title", "description", "contributor"]) {
      if (!isText(r?.[field])) fail(at, `"${field}" must be a non-empty string`);
    }

    if (r?.url != null && !isUrl(r.url)) fail(at, `"url" must be an https URL or a site-relative path`);
    // A playlist has no single video id, so a YouTube link is an equal way to
    // identify the resource. What is not allowed is a video with neither.
    if (r?.kind === "video" && !isText(r?.youtubeId) && !isText(r?.url)) {
      fail(at, `kind "video" needs a "youtubeId" or a "url"`);
    }
    if (r?.lastVerifiedAt != null && !ISO_RE.test(String(r.lastVerifiedAt))) {
      fail(at, `"lastVerifiedAt" must be an ISO-8601 UTC timestamp (…Z)`);
    }
    if (r?.featured != null && typeof r.featured !== "boolean") {
      fail(at, `"featured" must be a boolean`);
    }
    if (r?.tags != null && (!Array.isArray(r.tags) || r.tags.some((t) => typeof t !== "string"))) {
      fail(at, `"tags" must be an array of strings`);
    }
  });
}

console.log(`checked ${files.length} subject(s), ${resourceCount} resource(s)`);

if (errors.length > 0) {
  console.error(`\n${errors.length} problem(s):`);
  for (const error of errors) console.error(`  x ${error}`);
  process.exit(1);
}

console.log("ok - all manifests valid");
