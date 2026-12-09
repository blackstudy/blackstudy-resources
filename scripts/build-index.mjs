#!/usr/bin/env node
/**
 * Regenerates index/subjects.json from subjects/*.json.
 *
 * The index is derived data: never edit it by hand, and never commit a change
 * to subjects/ without running this, or index/subjects.json goes stale and
 * `npm run check` fails.
 *
 *   node scripts/build-index.mjs           write the index
 *   node scripts/build-index.mjs --check   fail if the index is stale (CI)
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const subjectsDir = join(root, "subjects");
const outFile = join(root, "index", "subjects.json");
const check = process.argv.includes("--check");

const files = readdirSync(subjectsDir)
  .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
  .sort();

const subjects = files.map((file) => {
  const data = JSON.parse(readFileSync(join(subjectsDir, file), "utf8"));
  return {
    id: data.id,
    slug: data.slug,
    name: data.name,
    code: data.code,
    programme: data.programme,
    university: data.university ?? null,
    semester: data.semester,
    academicYear: data.academicYear ?? null,
    description: data.description,
    syllabusUrl: data.syllabusUrl ?? null,
    indexable: data.indexable,
    indexingStatus: data.indexingStatus,
    createdAt: data.createdAt,
    resourceCount: Array.isArray(data.resources) ? data.resources.length : 0,
    updatedAt: data.updatedAt,
  };
});

// Programme, then semester, then name — the order a student browses in.
subjects.sort(
  (a, b) =>
    a.programme.localeCompare(b.programme) ||
    a.semester - b.semester ||
    a.name.localeCompare(b.name),
);

// Content-derived rather than a wall clock: running the script with no edits
// must produce a byte-identical file, or every run dirties the working tree.
const contentUpdatedAt = subjects.reduce(
  (max, s) => (s.updatedAt > max ? s.updatedAt : max),
  "",
);

const index = {
  schemaVersion: 1,
  contentUpdatedAt: contentUpdatedAt || null,
  subjectCount: subjects.length,
  resourceCount: subjects.reduce((n, s) => n + s.resourceCount, 0),
  subjects,
};

const serialized = `${JSON.stringify(index, null, 2)}\n`;

if (check) {
  const current = existsSync(outFile) ? readFileSync(outFile, "utf8") : "";
  if (current !== serialized) {
    console.error("index/subjects.json is stale - run `npm run index` and commit the result.");
    process.exit(1);
  }
  console.log(`ok - index up to date (${index.subjectCount} subject(s), ${index.resourceCount} resource(s))`);
} else {
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, serialized, "utf8");
  console.log(
    `wrote index/subjects.json - ${index.subjectCount} subject(s), ` +
      `${index.resourceCount} resource(s), contentUpdatedAt ${index.contentUpdatedAt ?? "n/a"}`,
  );
}
