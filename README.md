# blackstudy-resources

Subject manifests for [BlackStudy](https://blackstudy.pages.dev): **one JSON
file per subject** holding every note, paper, video and link the site shows.

This repo is served as a static CDN, never read through an API:

```
https://cdn.jsdelivr.net/gh/blackstudy/blackstudy-resources@main/subjects/<slug>.json
```

so a subject page loads its links without touching the Cloudflare Worker or D1.

## Layout

```
blackstudy-resources/
├── index/subjects.json                 generated master index — never edit by hand
├── schema/subject-manifest.schema.json the contract, keep in sync with scripts/
├── scripts/
│   ├── validate.mjs                    checks every manifest
│   └── build-index.mjs                 regenerates index/subjects.json
├── subjects/
│   ├── _template.json                  copy this for a new subject
│   └── <subject-slug>.json             one file per subject (slug is globally unique)
├── package.json
└── README.md
```

## Adding a subject

```powershell
copy subjects\_template.json subjects\my-subject.json
# edit subjects\my-subject.json
npm run validate
npm run index
git add -A
git commit -m "Add my-subject"
git push
```

`npm run check` runs validation plus an index freshness check — run it before
every push. There are no dependencies to install; these are plain Node scripts.

## Rules

1. **Slug is the filename.** `subjects/dbms.json` must contain `"slug": "dbms"`.
   Slugs are globally unique across the repo, including resource slugs.
2. **`index/subjects.json` is generated.** Editing it by hand will be overwritten
   and causes merge conflicts between contributors.
3. **This repo is public and permanent.** No paid or premium content, no secrets,
   no personal data. Once a file is on jsDelivr it stays cached even after you
   delete it here.
4. **Links only, no binaries.** PDFs belong in `blackstudy-pdfs`.

## Caching

| URL form | jsDelivr cache |
|---|---|
| `@main` | up to 12 hours |
| `@content-2026-12-09` (a tag) | effectively forever |

A new subject pushed to `main` can take up to 12 hours to appear. Tag a release
(`git tag content-YYYY-MM-DD && git push --tags`) when you need it live
immediately, and point the app at that tag.

## Schema

See [`schema/subject-manifest.schema.json`](schema/subject-manifest.schema.json).
Fields mirror the `subjects` and `resources` tables in BlackStudy's D1 database
so data can move in either direction without a rewrite.

### Who reads this repository

The BlackStudy site renders from here, not just from its own database:

| Site page | File |
|---|---|
| `/subjects/<slug>` | `subjects/<slug>.json` |
| `/subjects`, `/courses`, `/`, `sitemap.xml`, `llms.txt`, the v1 API | `index/subjects.json` |

Every read is guarded. The site compares what it fetched against a cheap
aggregate of its own database and falls back to querying D1 directly whenever
the two disagree — a manifest older than the subject row, an index whose
subject count no longer matches, a file that fails its shape check. So a slow
or stale CDN makes the site no worse than it was, and a change made in the
admin appears immediately rather than waiting out the 12-hour `@main` cache.

The fields are therefore a contract, not a convenience: dropping one that the
site reads breaks a page, and the schema's `additionalProperties: false` is
what makes that failure loud instead of silent.
