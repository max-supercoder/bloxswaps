/**
 * Compares the CMS's responses against the old NestJS content API, endpoint by endpoint. Both read
 * the same source content, so any difference is the port changing behaviour.
 *
 *   node scripts/diff-against-api.mjs <oldApiBase> [cmsBase]
 *
 * The old API must be running from the feat/admin-cms worktree against the BloxSwaps database, and
 * the CMS against its own copy of the same content.
 *
 * Three known and intended differences, all in docs/cms-port-decisions.md: a post card's
 * `category.postCount` exists on the old side only, taxonomy `postCount` now counts published
 * posts where the old API counted drafts too, and a non-English post listing now includes
 * English-only posts the old API omitted.
 */

const OLD = process.argv[2];
const NEW = process.argv[3] ?? "http://localhost:3002";
if (!OLD) {
  console.error(
    "Usage: node scripts/diff-against-api.mjs <oldApiBase> [cmsBase]",
  );
  process.exit(2);
}

/**
 * Deviation 1: the old API shipped postCount on a post card, derived from a _count the post query
 * never loaded, so it was always 0. The port omits the field there. Matched by path suffix so a
 * real difference anywhere else still fails the run.
 */
const isCardCountDeviation = (path) => path.endsWith(".category.postCount");

/**
 * Deviation 2: taxonomy postCount counts published posts only, where the old API counted drafts and
 * scheduled posts too. Expected only when the new count is lower — a higher one is a real bug.
 */
const isTaxonomyCountDeviation = (path, a, b) =>
  path.endsWith(".postCount") &&
  !isCardCountDeviation(path) &&
  typeof a === "number" &&
  typeof b === "number" &&
  b <= a;

let differences = 0;
let expected = 0;

const get = async (base, path) => {
  const response = await fetch(`${base}${path}`);
  return {
    status: response.status,
    body: await response.json().catch(() => null),
  };
};

/** Walks both payloads and reports every leaf that disagrees, rather than dumping two blobs. */
function compare(path, a, b) {
  if (a === b) return;

  if (isTaxonomyCountDeviation(path, a, b)) {
    expected++;
    return;
  }

  if (
    a === null ||
    b === null ||
    typeof a !== "object" ||
    typeof b !== "object"
  ) {
    differences++;
    return console.log(
      `  ${path}\n     old: ${JSON.stringify(a)}\n     new: ${JSON.stringify(b)}`,
    );
  }

  if (
    Array.isArray(a) !== Array.isArray(b) ||
    (Array.isArray(a) && a.length !== b.length)
  ) {
    differences++;
    return console.log(
      `  ${path}  length ${a.length ?? "?"} → ${b.length ?? "?"}`,
    );
  }

  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const childPath = `${path}.${key}`;
    if (isCardCountDeviation(childPath) && !(key in b)) {
      expected++;
      continue;
    }
    if (!(key in a)) {
      differences++;
      console.log(
        `  ${path}.${key}  only on the new side: ${JSON.stringify(b[key])}`,
      );
    } else if (!(key in b)) {
      differences++;
      console.log(
        `  ${path}.${key}  only on the old side: ${JSON.stringify(a[key])}`,
      );
    } else {
      compare(`${path}.${key}`, a[key], b[key]);
    }
  }
}

/**
 * `deviates` marks an endpoint whose differences are deviation 3 — a non-English post listing.
 * They are still printed in full; they just do not fail the run. Nothing is hidden.
 */
async function diff(label, path, { deviates = false } = {}) {
  const [oldSide, newSide] = await Promise.all([
    get(OLD, path),
    get(NEW, path),
  ]);

  if (oldSide.status !== newSide.status) {
    differences++;
    return console.log(
      `${label}\n  status ${oldSide.status} → ${newSide.status}`,
    );
  }

  const before = differences;
  console.log(
    deviates ? `${label}  [deviation 3 — differences expected]` : label,
  );
  compare("data", oldSide.body?.data, newSide.body?.data);
  if (differences === before) return console.log("  identical");
  if (deviates) {
    expected += differences - before;
    differences = before;
  }
}

const list = await get(NEW, "/content/posts/en?pageSize=3");
const slug = list.body?.data?.items?.[0]?.slug;
if (!slug) throw new Error("No published English posts on the CMS side");

await diff("GET /content/posts/en?pageSize=3", "/content/posts/en?pageSize=3");
await diff("GET /content/posts/en/featured", "/content/posts/en/featured");
await diff(`GET /content/posts/en/${slug}`, `/content/posts/en/${slug}`);
await diff("GET /content/posts/sv?pageSize=3", "/content/posts/sv?pageSize=3", {
  deviates: true,
});
await diff(
  "GET /content/pages?path=/mm2-values",
  "/content/pages?path=%2Fmm2-values&locale=en",
);
await diff("GET /content/categories", "/content/categories");
await diff("GET /content/tags", "/content/tags");
await diff("GET /content/authors", "/content/authors");
await diff(
  "GET /content/posts/en/missing (404)",
  "/content/posts/en/no-such-post-anywhere",
);

const summary = differences
  ? `${differences} unexpected difference(s)`
  : "no unexpected differences";
const ignored = expected ? `, ${expected} documented deviation(s) ignored` : "";

console.log(`\n${summary}${ignored}`);
process.exit(differences ? 1 : 0);
