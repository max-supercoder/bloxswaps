/**
 * Asserts that a running CMS still serves the frozen public read contract — the eleven
 * `GET /content/*` endpoints `apps/web` depends on. Field lists are duplicated here on purpose:
 * this is the tripwire, so it has to fail when the implementation changes shape.
 *
 *   node scripts/check-contract.mjs [baseUrl] [pagePath]
 *
 * Defaults to http://localhost:3002 and /mm2-values. Exits non-zero on the first mismatch.
 */

const BASE = process.argv[2] ?? "http://localhost:3002";
const PAGE_PATH = process.argv[3] ?? "/mm2-values";

const CARD =
  "authors,category,excerpt,featuredImageAlt,featuredImageUrl,id,isFeatured,locale,publishedAt,slug,title";
const SHAPES = {
  card: CARD,
  post: `${CARD},alternates,banners,body,metaDescription,metaTitle,tags`,
  meta: "page,pageSize,total,totalPages",
  author: "avatarUrl,bio,id,name,slug,socialLinks,title",
  category: "featuredImageUrl,iconUrl,id,name,postCount,slug,translations",
  categoryTranslation: "locale,metaDescription,metaTitle,name,pageDescription",
  tag: "id,name,postCount,slug",
  tagSummary: "id,name,slug",
  page: "body,faqSchema,faqs,locale,metaDescription,metaTitle,path",
  faq: "answer,id,question",
  redirect: "createdAt,fromPath,id,statusCode,toPath",
};

let failures = 0;
let skipped = 0;

const keysOf = (value) => Object.keys(value).sort().join(",");

/// Both sides are compared as sets, so a shape can be written in whatever order reads best.
const normalise = (fields) => fields.split(",").sort().join(",");

function check(label, actual, expected) {
  actual = normalise(actual);
  expected = normalise(expected);
  if (actual === expected) return console.log(`  ok   ${label}`);

  failures++;
  console.log(`  FAIL ${label}`);
  console.log(`       expected ${expected}`);
  console.log(`       actual   ${actual}`);
}

async function get(path) {
  const response = await fetch(`${BASE}${path}`);
  const body = response.status === 204 ? null : await response.json();

  return { status: response.status, body };
}

async function checkStatus(label, path, expected) {
  const { status } = await get(path);
  check(`${label} → ${expected}`, String(status), String(expected));
}

/** Every endpoint ships `{ data }` — callers unwrap it, so a bare payload breaks all of them. */
async function data(path) {
  const { status, body } = await get(path);
  if (status !== 200)
    throw new Error(`${path} returned ${status}, expected 200`);
  if (!body || !("data" in body))
    throw new Error(`${path} is missing the { data } envelope`);

  return body.data;
}

console.log(`Checking ${BASE}\n`);

console.log("posts");
const list = await data("/content/posts/en?pageSize=2");
check("list.meta", keysOf(list.meta), SHAPES.meta);
if (list.items.length === 0)
  throw new Error("No published English posts — cannot verify shapes");
const [firstCard] = list.items;
check("list.items[]", keysOf(firstCard), SHAPES.card);
check("card.authors[]", keysOf(firstCard.authors[0] ?? {}), SHAPES.author);
// A card's category is deliberately the summary — no translations, no postCount.
check(
  "card.category",
  keysOf(firstCard.category),
  "featuredImageUrl,iconUrl,id,name,slug",
);

const featured = await data("/content/posts/en/featured");
check("featured is an array", String(Array.isArray(featured)), "true");
if (featured.length) check("featured[]", keysOf(featured[0]), SHAPES.card);

const post = await data(`/content/posts/en/${firstCard.slug}`);
check("post", keysOf(post), SHAPES.post);
check("post.alternates[]", keysOf(post.alternates[0] ?? {}), "locale,slug");
if (post.tags.length)
  check("post.tags[]", keysOf(post.tags[0]), SHAPES.tagSummary);
await checkStatus(
  "missing post",
  "/content/posts/en/no-such-post-anywhere",
  404,
);
await checkStatus("bad pagination", "/content/posts/en?page=0", 400);
// The routes fall back to English for a missing translation, so an unknown locale has to be
// refused at the edge — otherwise it silently serves English under a code that does not exist.
await checkStatus("unsupported locale", "/content/posts/zz", 400);

console.log("\npages");
const page = await data(
  `/content/pages?path=${encodeURIComponent(PAGE_PATH)}&locale=en`,
);
check("page", keysOf(page), SHAPES.page);
if (page.faqs.length) check("page.faqs[]", keysOf(page.faqs[0]), SHAPES.faq);
await checkStatus("page without path", "/content/pages", 400);
await checkStatus(
  "page in an unsupported locale",
  `/content/pages?path=${encodeURIComponent(PAGE_PATH)}&locale=zz`,
  400,
);
await checkStatus(
  "unregistered page",
  "/content/pages?path=/nothing-here",
  404,
);

console.log("\ntaxonomy");
const categories = await data("/content/categories");
check("categories[]", keysOf(categories[0] ?? {}), SHAPES.category);
check(
  "category.translations[]",
  keysOf(categories[0]?.translations[0] ?? {}),
  SHAPES.categoryTranslation,
);
check(
  "category by slug",
  keysOf(await data(`/content/categories/${categories[0].slug}`)),
  SHAPES.category,
);
await checkStatus(
  "missing category",
  "/content/categories/no-such-category",
  404,
);

const tags = await data("/content/tags");
check("tags[]", keysOf(tags[0] ?? {}), SHAPES.tag);
check(
  "tag by slug",
  keysOf(await data(`/content/tags/${tags[0].slug}`)),
  SHAPES.tag,
);
await checkStatus("missing tag", "/content/tags/no-such-tag", 404);

const authors = await data("/content/authors");
check("authors[]", keysOf(authors[0] ?? {}), SHAPES.author);
check(
  "author by slug",
  keysOf(await data(`/content/authors/${authors[0].slug}`)),
  SHAPES.author,
);
await checkStatus("missing author", "/content/authors/no-such-author", 404);

console.log("\nredirects");
await checkStatus(
  "missing redirect",
  "/content/redirects?path=/nothing-here",
  404,
);
await checkStatus("redirect without path", "/content/redirects", 400);
const { status, body } = await get("/content/redirects?path=/probe");
if (status === 200) {
  check("redirect", keysOf(body.data), SHAPES.redirect);
} else if (status === 404) {
  skipped++;
  console.log("  skip redirect payload — no Redirect rows to serve");
} else {
  failures++;
  console.log(`  FAIL redirect probe returned ${status}`);
}

console.log(
  `\n${failures ? `${failures} mismatch(es)` : "contract intact"}${skipped ? `, ${skipped} skipped` : ""}`,
);
process.exit(failures ? 1 : 0);
