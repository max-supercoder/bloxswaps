/**
 * Compares the CMS's responses against the old NestJS content API, endpoint by endpoint. Both read
 * the same source content, so any difference is the port changing behaviour.
 *
 *   node scripts/diff-against-api.mjs <oldApiBase> [cmsBase]
 *
 * The old API must be running from the feat/admin-cms worktree against the BloxSwaps database, and
 * the CMS against its own copy of the same content.
 *
 * Known and intended: a post card's `category.postCount` exists on the old side only. See
 * docs/cms-port-decisions.md.
 */

const OLD = process.argv[2];
const NEW = process.argv[3] ?? "http://localhost:3002";
if (!OLD) {
  console.error(
    "Usage: node scripts/diff-against-api.mjs <oldApiBase> [cmsBase]",
  );
  process.exit(2);
}

let differences = 0;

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
  if (differences === before) console.log("  identical");
}

const list = await get(NEW, "/content/posts/en?pageSize=3");
const slug = list.body?.data?.items?.[0]?.slug;
if (!slug) throw new Error("No published English posts on the CMS side");

await diff("GET /content/posts/en?pageSize=3", "/content/posts/en?pageSize=3");
await diff("GET /content/posts/en/featured", "/content/posts/en/featured");
await diff(`GET /content/posts/en/${slug}`, `/content/posts/en/${slug}`);
await diff("GET /content/posts/sv?pageSize=3", "/content/posts/sv?pageSize=3");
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

console.log(
  `\n${differences ? `${differences} difference(s) — check each against docs/cms-port-decisions.md` : "no differences"}`,
);
process.exit(differences ? 1 : 0);
