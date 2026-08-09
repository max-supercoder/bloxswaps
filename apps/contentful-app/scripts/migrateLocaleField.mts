import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

// One-off per environment. Adds a `language` reference field pointing at the
// Locale content type to blog/author/category, then backfills it from the old
// `locale` string field. The old field is left untouched so the rollout is
// reversible — drop it once the web app reads `language` everywhere.
//
// Pass --dry to see what would change without writing, or --schema to add the
// field without backfilling (the backfill republishes entries, which fans out
// to the revalidation webhook).

const CONTENT_TYPES = ["blog", "author", "category"];
const PAGE_SIZE = 100;
const CMA_BASE = "https://api.contentful.com";

const dryRun = process.argv.includes("--dry");
const schemaOnly = process.argv.includes("--schema");

const spaceId = process.env.CONTENTFUL_SPACE_ID;
const environment = process.env.CONTENTFUL_ENVIRONMENT || "master";
const token = process.env.CONTENTFUL_MANAGEMENT_TOKEN;

if (!spaceId) throw new Error("CONTENTFUL_SPACE_ID is not configured");
if (!token) throw new Error("CONTENTFUL_MANAGEMENT_TOKEN is not configured");

const cmaUrl = (path: string) =>
  `${CMA_BASE}/spaces/${spaceId}/environments/${environment}${path}`;

async function cma(path: string, init: RequestInit = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(cmaUrl(path), {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/vnd.contentful.management.v1+json",
        ...(init.headers || {}),
      },
    });

    // The CMA caps writes at a few per second; back off rather than fail a
    // migration halfway through.
    if (res.status === 429 && attempt < 5) {
      const retryAfter = Number(
        res.headers.get("x-contentful-ratelimit-reset"),
      );
      await new Promise((r) => setTimeout(r, (retryAfter || 1) * 1000));
      continue;
    }

    if (!res.ok)
      throw new Error(
        `CMA ${init.method || "GET"} ${path} failed: ${res.status} ${await res.text()}`,
      );
    return res.json();
  }
}

const LANGUAGE_FIELD = {
  id: "language",
  name: "Language",
  type: "Link",
  linkType: "Entry",
  localized: false,
  required: false,
  validations: [
    {
      linkContentType: ["locale"],
      message:
        "Pick a Locale entry — to support a new language, add a Locale entry instead of editing this field",
    },
  ],
  disabled: false,
  omitted: false,
};

// ── 1. Schema ──────────────────────────────────────────────────────────

async function addLanguageField(contentTypeId: string) {
  const contentType = await cma(`/content_types/${contentTypeId}`);

  if (contentType.fields.some((f: { id: string }) => f.id === "language")) {
    console.log(`  ${contentTypeId}: language field already present`);
    return;
  }
  if (dryRun) {
    console.log(`  ${contentTypeId}: would add language field`);
    return;
  }

  // Echo the existing fields back verbatim — a content type PUT replaces the
  // whole field list, and dropping one here would delete live data.
  const updated = await cma(`/content_types/${contentTypeId}`, {
    method: "PUT",
    headers: { "X-Contentful-Version": String(contentType.sys.version) },
    body: JSON.stringify({
      name: contentType.name,
      description: contentType.description,
      displayField: contentType.displayField,
      fields: [...contentType.fields, LANGUAGE_FIELD],
    }),
  });

  await cma(`/content_types/${contentTypeId}/published`, {
    method: "PUT",
    headers: { "X-Contentful-Version": String(updated.sys.version) },
  });

  console.log(`  ${contentTypeId}: language field added and published`);
}

// ── 2. Backfill ────────────────────────────────────────────────────────

interface CmaEntry {
  sys: {
    id: string;
    version: number;
    publishedVersion?: number;
    archivedVersion?: number;
  };
  fields: Record<string, Record<string, unknown>>;
}

const entryLink = (code: string) => ({
  "en-US": { sys: { type: "Link", linkType: "Entry", id: `locale-${code}` } },
});

async function backfill(contentTypeId: string) {
  const stats = {
    linked: 0,
    skipped: 0,
    noLocale: 0,
    leftAsDraft: 0,
    archived: 0,
  };

  for (let skip = 0; ; skip += PAGE_SIZE) {
    const page = await cma(
      `/entries?content_type=${contentTypeId}&limit=${PAGE_SIZE}&skip=${skip}`,
    );

    for (const entry of page.items as CmaEntry[]) {
      if (entry.fields.language) {
        stats.skipped++;
        continue;
      }

      // Archived entries reject any edit; they're off the live site anyway.
      if (entry.sys.archivedVersion) {
        stats.archived++;
        continue;
      }

      const code = entry.fields.locale?.["en-US"];
      if (typeof code !== "string") {
        stats.noLocale++;
        console.warn(`    ${entry.sys.id}: no locale value — skipped`);
        continue;
      }

      if (dryRun) {
        stats.linked++;
        continue;
      }

      // An entry with unpublished edits must not be republished here — that
      // would push someone's in-progress draft live.
      const wasPublishedAndClean =
        entry.sys.publishedVersion === entry.sys.version - 1;

      const updated = await cma(`/entries/${entry.sys.id}`, {
        method: "PUT",
        headers: { "X-Contentful-Version": String(entry.sys.version) },
        body: JSON.stringify({
          fields: { ...entry.fields, language: entryLink(code) },
        }),
      });

      if (wasPublishedAndClean) {
        await cma(`/entries/${entry.sys.id}/published`, {
          method: "PUT",
          headers: { "X-Contentful-Version": String(updated.sys.version) },
        });
      } else if (entry.sys.publishedVersion) {
        stats.leftAsDraft++;
      }

      stats.linked++;
    }

    if (skip + PAGE_SIZE >= page.total) break;
  }

  console.log(
    `  ${contentTypeId}: ${stats.linked} linked, ${stats.skipped} already linked` +
      (stats.noLocale ? `, ${stats.noLocale} without a locale` : "") +
      (stats.archived ? `, ${stats.archived} archived (skipped)` : "") +
      (stats.leftAsDraft
        ? `, ${stats.leftAsDraft} left unpublished (had pending drafts)`
        : ""),
  );
}

// ── Run ────────────────────────────────────────────────────────────────

console.log(
  `${dryRun ? "[dry run] " : ""}Migrating "${environment}"\n\nSchema:`,
);
for (const contentTypeId of CONTENT_TYPES)
  await addLanguageField(contentTypeId);

if (schemaOnly) {
  console.log("\nSchema only — re-run without --schema to backfill entries.");
} else {
  console.log("\nBackfill:");
  for (const contentTypeId of CONTENT_TYPES) await backfill(contentTypeId);

  console.log(
    dryRun
      ? "\nDry run — nothing written. Re-run without --dry to apply."
      : "\nDone. The old `locale` field is untouched; remove it once the apps read `language`.",
  );
}
