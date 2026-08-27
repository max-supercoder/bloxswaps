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

/// The only locale `pickByLocale` falls back to. Written out because a plain script cannot import
/// `defaultLocale` from `@bloxswaps/common`.
const FALLBACK_LOCALE = "en";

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

async function diff(label, path) {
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
  console.log(label);
  compare("data", oldSide.body?.data, newSide.body?.data);
  if (differences === before) return console.log("  identical");
}

/**
 * Deviation 3: a non-English listing now includes posts that only have English copy, so the two
 * sides hold different sets of cards and a positional walk would report every one of them.
 *
 * Aligned on slug instead, which keeps this as specific as the other two deviations. A card the
 * new side added counts as the deviation only when it is the deviation, and `pickByLocale` falls
 * back to English and to nothing else — so an English card is the only addition this can explain.
 * Anything else is a post the old API withheld and the new one serves, whether that is the locale
 * that was asked for or a locale neither side should be returning, and both are real differences.
 *
 * A card on both sides still has to match field for field, and one that vanished is a difference
 * unless the extra cards pushed it off the end of a capped listing.
 *
 * `cards` reads the array out of the payload — the listing wraps it in `items`, featured is bare.
 */
async function diffLocaleListing(label, path, cards) {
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
  console.log(`${label}  [deviation 3 — English-only posts expected]`);

  const bySlug = (list) =>
    new Map((list ?? []).map((card) => [card.slug, card]));
  const oldCards = bySlug(cards(oldSide.body?.data));
  const newCards = bySlug(cards(newSide.body?.data));

  let fallbacks = 0;
  for (const [slug, card] of newCards)
    if (!oldCards.has(slug)) {
      if (card.locale === FALLBACK_LOCALE) {
        fallbacks++;
        expected++;
        console.log(
          `  + ${slug}  English fallback, absent from the old listing`,
        );
      } else {
        differences++;
        console.log(
          `  + ${slug}  in ${card.locale}, so not the English fallback`,
        );
      }
    }

  // The featured endpoint returns min(available, cap). Both sides returning the same number while
  // the new one gained fallback cards means that number is the cap, and something had to fall off
  // the end to make room. The paged listing is asked for more than it holds, so its sizes never
  // match. Counted from the fallbacks alone: an addition that is not the deviation explains
  // nothing.
  const isCapped = fallbacks > 0 && newCards.size === oldCards.size;

  for (const [slug, card] of oldCards) {
    const match = newCards.get(slug);
    if (!match) {
      if (isCapped) {
        expected++;
        console.log(`  - ${slug}  pushed off the end of a full listing`);
      } else {
        differences++;
        console.log(`  - ${slug}  gone from the new listing`);
      }
      continue;
    }
    compare(`data.${slug}`, card, match);
  }

  // Every fallback card is one post the old side omitted, so the total must rise by exactly that
  // many. Only checkable while the page holds the whole listing — past that the rest of the
  // fallbacks are on later pages and cannot be counted, which the run says rather than assumes.
  const oldTotal = oldSide.body?.data?.meta?.total;
  const newTotal = newSide.body?.data?.meta?.total;
  if (typeof oldTotal === "number" && typeof newTotal === "number") {
    if (newCards.size < newTotal)
      console.log(
        `  meta.total  ${oldTotal} → ${newTotal}, not checked — the listing runs past one page`,
      );
    else if (newTotal === oldTotal + fallbacks) expected++;
    else {
      differences++;
      console.log(
        `  meta.total  ${oldTotal} → ${newTotal}, expected ${oldTotal + fallbacks}`,
      );
    }
  }

  if (differences === before) console.log("  no unexpected differences");
}

const list = await get(NEW, "/content/posts/en?pageSize=3");
const slug = list.body?.data?.items?.[0]?.slug;
if (!slug) throw new Error("No published English posts on the CMS side");

await diff("GET /content/posts/en?pageSize=3", "/content/posts/en?pageSize=3");
await diff("GET /content/posts/en/featured", "/content/posts/en/featured");
await diff(`GET /content/posts/en/${slug}`, `/content/posts/en/${slug}`);
// A page size the listing cannot truncate, so a card missing from the new side means it is gone
// rather than pushed onto the next page by the ones deviation 3 adds.
await diffLocaleListing(
  "GET /content/posts/sv?pageSize=100",
  "/content/posts/sv?pageSize=100",
  (data) => data?.items,
);
await diffLocaleListing(
  "GET /content/posts/sv/featured",
  "/content/posts/sv/featured",
  (data) => data,
);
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
