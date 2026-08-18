import { slugifyName } from "@bloxswaps/common";
import {
  type Author,
  type Category,
  ContentStatus,
  type PostTranslation,
  type Prisma,
  TranslationStatus,
} from "@bloxswaps/database";
import { prisma } from "@bloxswaps/database/client";
import {
  type ContentfulAsset,
  type ContentfulEmbeddedEntry,
  type ContentfulNode,
  contentfulToTiptap,
  createConversionReport,
} from "./contentful-to-tiptap";

// The Contentful environment holding the full catalogue. apps/web/.env.local points at
// `development`, which is short ~170 entries, so the migration pins master rather than reading it.
const CONTENTFUL_ENVIRONMENT = "master";

// Pulling each entry's body, asset links and alternates costs ~1,040 complexity against Contentful's
// 11,000 ceiling, so pages are 10 wide — far below the 100-item collection limit.
const PAGE_SIZE = 10;

// Alternates fan out across every locale, so the limit tracks the locale count, not a round number.
const ALTERNATES_LIMIT = 30;

// Locale treated as the source of truth — its entry supplies the post's author, category and image.
const SOURCE_LOCALE = "en";

// Slug for the category assigned to articles Contentful left uncategorised. Post.categoryId is not
// nullable, and inventing a category from the title would be a guess, so they land here visibly.
const FALLBACK_CATEGORY_SLUG = "uncategorised";
const FALLBACK_CATEGORY_GAME = "Uncategorised";

interface BlogEntry {
  sys: {
    id: string;
    firstPublishedAt: string | null;
    publishedAt: string | null;
  };
  title: string | null;
  description: string | null;
  summary: string | null;
  slug: string | null;
  language: { code: string } | null;
  category: {
    slug: string | null;
    title: string | null;
    featuredImage: { url: string | null } | null;
    featureIcon: { url: string | null } | null;
  } | null;
  author: {
    name: string | null;
    bio: string | null;
    jobTitle: string | null;
    socialLinks: (string | null)[] | null;
    profileImage: { url: string | null } | null;
  } | null;
  image: {
    url: string | null;
    title: string | null;
    description: string | null;
  } | null;
  body: {
    json: ContentfulNode;
    links: {
      assets: { block: (ContentfulAsset | null)[] };
      entries: {
        block: (ContentfulEmbeddedEntry | null)[];
        inline: (ContentfulEmbeddedEntry | null)[];
      };
    };
  } | null;
  faqCollection: {
    items: ({
      question: string | null;
      answer: { json: ContentfulNode } | null;
    } | null)[];
  } | null;
  alternatesCollection: { items: ({ sys: { id: string } } | null)[] } | null;
}

const ENTRY_QUERY = `
  query MigrateBlog($limit: Int!, $skip: Int!, $alternatesLimit: Int!) {
    blogCollection(limit: $limit, skip: $skip, order: sys_firstPublishedAt_DESC) {
      items {
        sys { id firstPublishedAt publishedAt }
        title
        description
        summary
        slug
        language { code }
        category { ... on Category { slug title featuredImage { url } featureIcon { url } } }
        author { name bio jobTitle socialLinks profileImage { url } }
        image { url title description }
        body {
          json
          links {
            assets { block { sys { id } url title description width height } }
            entries {
              block { __typename sys { id } ... on Cta { url content { json } } }
              inline { __typename sys { id } ... on Cta { url content { json } } }
            }
          }
        }
        faqCollection(limit: 20) {
          items { ... on FaqItem { question answer { json } } }
        }
        alternatesCollection(limit: $alternatesLimit) {
          items { ... on Blog { sys { id } } }
        }
      }
    }
  }
`;

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`${key} is not set — add it to apps/api/.env`);
  return value;
}

async function fetchEntries(): Promise<BlogEntry[]> {
  const spaceId = requireEnv("CONTENTFUL_SPACE_ID");
  const accessToken = requireEnv("CONTENTFUL_ACCESS_TOKEN");
  const endpoint = `https://graphql.contentful.com/content/v1/spaces/${spaceId}/environments/${CONTENTFUL_ENVIRONMENT}`;

  const entries: BlogEntry[] = [];

  for (let skip = 0; ; skip += PAGE_SIZE) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        query: ENTRY_QUERY,
        variables: {
          limit: PAGE_SIZE,
          skip,
          alternatesLimit: ALTERNATES_LIMIT,
        },
      }),
    });

    if (!response.ok)
      throw new Error(
        `Contentful returned ${response.status} fetching entries at skip=${skip}`,
      );

    // `json()` hands back `any`, which would let a Contentful schema change surface as undefined
    // fields deep inside the migration instead of a clear failure here at the boundary.
    const payload: unknown = await response.json();
    if (typeof payload !== "object" || payload === null)
      throw new Error("Contentful returned a non-object payload");

    const { errors, data } = payload as {
      errors?: unknown;
      data?: { blogCollection?: { items?: (BlogEntry | null)[] } };
    };

    if (errors)
      throw new Error(`Contentful GraphQL errors: ${JSON.stringify(errors)}`);

    const items = data?.blogCollection?.items;
    if (!Array.isArray(items))
      throw new Error(
        `Contentful returned no blogCollection.items at skip=${skip}`,
      );

    const page: BlogEntry[] = items.filter(
      (item): item is BlogEntry => item !== null,
    );
    entries.push(...page);

    // Terminate on the unfiltered count — a null entry in an otherwise full page must not be
    // mistaken for the last page.
    if (items.length < PAGE_SIZE) break;
  }

  return entries;
}

/**
 * Groups entries into one cluster per article. Contentful stores a separate entry per language and
 * links them through `alternates`, but 88 of those links are one-directional — reading alternates
 * off a single entry misses translations, so the clusters are closed transitively instead.
 */
function clusterByAlternates(entries: BlogEntry[]): BlogEntry[][] {
  const parent = new Map<string, string>();

  const find = (id: string): string => {
    if (!parent.has(id)) parent.set(id, id);
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root) as string;
    while (parent.get(id) !== root) {
      const next = parent.get(id) as string;
      parent.set(id, root);
      id = next;
    }
    return root;
  };

  const union = (a: string, b: string) => {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent.set(rootA, rootB);
  };

  const byId = new Map(entries.map((entry) => [entry.sys.id, entry]));

  for (const entry of entries) {
    find(entry.sys.id);
    for (const alternate of entry.alternatesCollection?.items ?? []) {
      if (alternate?.sys.id && byId.has(alternate.sys.id))
        union(entry.sys.id, alternate.sys.id);
    }
  }

  const clusters = new Map<string, BlogEntry[]>();
  for (const entry of entries) {
    const root = find(entry.sys.id);
    const cluster = clusters.get(root);
    if (cluster) cluster.push(entry);
    else clusters.set(root, [entry]);
  }

  return [...clusters.values()];
}

const publishedTime = (entry: BlogEntry) =>
  new Date(entry.sys.firstPublishedAt ?? 0).getTime();

/**
 * Picks the entry that defines the post. English wins because it is the editorial source; without
 * it the earliest-published entry stands in, so a translation-only article still migrates.
 */
const pickCanonical = (cluster: BlogEntry[]): BlogEntry =>
  cluster.find((entry) => entry.language?.code === SOURCE_LOCALE) ??
  [...cluster].sort((a, b) => publishedTime(a) - publishedTime(b))[0];

interface MigrationReport {
  clusters: number;
  postsWritten: number;
  translationsWritten: number;
  skippedNoLocale: string[];
  skippedNoSlugOrTitle: string[];
  droppedDuplicateLocale: string[];
  droppedDuplicateSlug: string[];
  clustersWithoutSource: string[];
  clustersUncategorised: string[];
  faqsFolded: number;
}

/**
 * Contentful stores a bio as one plain-text field; `Author.bio` is a Tiptap document. Written
 * through raw, the string sits in the Json column and renders as nothing — the author page
 * flattens the bio with `tiptapToPlainText`, which returns "" for anything that isn't a document.
 */
function bioDocument(bio: string | null | undefined) {
  const paragraphs = (bio ?? "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (!paragraphs.length) return null;

  return {
    type: "doc",
    content: paragraphs.map((text) => ({
      type: "paragraph",
      content: [{ type: "text", text }],
    })),
  };
}

async function resolveAuthor(entry: BlogEntry): Promise<Author["id"]> {
  const name = entry.author?.name;
  if (!name) throw new Error(`Entry ${entry.sys.id} has no author`);

  const slug = slugifyName(name);
  const fields = {
    name,
    title: entry.author?.jobTitle ?? null,
    bio: bioDocument(entry.author?.bio),
    avatarUrl: entry.author?.profileImage?.url ?? null,
    // `{ label, url }`, not the bare URLs Contentful holds: the author page reads `link.url` and
    // derives the network from the hostname when the label is empty, which is what an unlabelled
    // migrated link is meant to be.
    socialLinks: (entry.author?.socialLinks ?? [])
      .filter((link): link is string => Boolean(link))
      .map((url) => ({ label: "", url })),
  };

  const author = await prisma.author.upsert({
    where: { slug },
    create: { slug, ...fields },
    update: fields,
  });

  return author.id;
}

async function resolveCategory(entry: BlogEntry): Promise<Category["id"]> {
  const slug = entry.category?.slug ?? FALLBACK_CATEGORY_SLUG;
  const game = entry.category?.title ?? FALLBACK_CATEGORY_GAME;

  const fields = {
    game,
    featuredImageUrl: entry.category?.featuredImage?.url ?? null,
    iconUrl: entry.category?.featureIcon?.url ?? null,
  };

  const category = await prisma.category.upsert({
    where: { slug },
    create: { slug, ...fields },
    update: fields,
  });

  // Contentful had no per-locale category copy to carry over, but a category with no source
  // translation renders as a blank name in the admin and falls back to the game name on the
  // public page — so the game name is written once, as copy an editor can then improve.
  await prisma.categoryTranslation.upsert({
    where: {
      categoryId_locale: { categoryId: category.id, locale: SOURCE_LOCALE },
    },
    create: { categoryId: category.id, locale: SOURCE_LOCALE, name: game },
    update: {},
  });

  return category.id;
}

/**
 * Contentful allows two unrelated articles to share a slug in the same language; PostTranslation
 * does not, because the slug is the public URL. Ownership is resolved once, globally, so the
 * winner is the newest entry regardless of the order clusters happen to be processed in.
 */
function resolveSlugOwners(entries: BlogEntry[]): Map<string, string> {
  const owners = new Map<string, string>();

  for (const entry of entries) {
    if (!entry.language?.code || !entry.slug) continue;

    const key = `${entry.language.code}::${entry.slug}`;
    const incumbent = entries.find((item) => item.sys.id === owners.get(key));

    if (!incumbent || publishedTime(entry) > publishedTime(incumbent))
      owners.set(key, entry.sys.id);
  }

  return owners;
}

async function migrateCluster(
  cluster: BlogEntry[],
  report: MigrationReport,
  conversion: ReturnType<typeof createConversionReport>,
  slugOwners: Map<string, string>,
) {
  const canonical = pickCanonical(cluster);

  if (!cluster.some((entry) => entry.language?.code === SOURCE_LOCALE))
    report.clustersWithoutSource.push(
      `${canonical.slug ?? canonical.sys.id} (${canonical.language?.code})`,
    );

  if (!canonical.category?.slug)
    report.clustersUncategorised.push(canonical.slug ?? canonical.sys.id);

  const [authorId, categoryId] = await Promise.all([
    resolveAuthor(canonical),
    resolveCategory(canonical),
  ]);

  const post = await prisma.post.upsert({
    where: { contentfulEntryId: canonical.sys.id },
    create: {
      status: ContentStatus.PUBLISHED,
      publishedAt: canonical.sys.firstPublishedAt
        ? new Date(canonical.sys.firstPublishedAt)
        : new Date(),
      featuredImageUrl: canonical.image?.url ?? null,
      featuredImageAlt:
        canonical.image?.description ?? canonical.image?.title ?? null,
      // Contentful credits exactly one writer per entry; the CMS byline is a list, so the single
      // resolved author is the whole of it.
      authors: { create: { authorId, position: 0 } },
      categoryId,
      contentfulEntryId: canonical.sys.id,
    },
    update: {
      featuredImageUrl: canonical.image?.url ?? null,
      featuredImageAlt:
        canonical.image?.description ?? canonical.image?.title ?? null,
      authors: {
        deleteMany: {},
        create: { authorId, position: 0 },
      },
      categoryId,
    },
  });

  report.postsWritten++;

  // One entry per locale. Where Contentful holds two, the most recently published wins — the pairs
  // are a June draft superseded by an August rewrite, and the unique index allows only one.
  const byLocale = new Map<PostTranslation["locale"], BlogEntry>();

  for (const entry of cluster) {
    const locale = entry.language?.code;

    if (!locale) {
      report.skippedNoLocale.push(entry.sys.id);
      continue;
    }

    if (!entry.slug || !entry.title) {
      report.skippedNoSlugOrTitle.push(`${entry.sys.id} (${locale})`);
      continue;
    }

    const existing = byLocale.get(locale);
    if (!existing) {
      byLocale.set(locale, entry);
      continue;
    }

    const loser =
      publishedTime(entry) > publishedTime(existing) ? existing : entry;
    const winner = loser === existing ? entry : existing;
    byLocale.set(locale, winner);
    report.droppedDuplicateLocale.push(
      `${loser.sys.id} (${locale}, ${loser.slug}) superseded by ${winner.sys.id}`,
    );
  }

  for (const [locale, entry] of byLocale) {
    const slugKey = `${locale}::${entry.slug}`;
    if (slugOwners.get(slugKey) !== entry.sys.id) {
      report.droppedDuplicateSlug.push(
        `${entry.sys.id} (${slugKey}) — slug already owned by ${slugOwners.get(slugKey)}`,
      );
      continue;
    }

    const links = {
      assets: new Map(
        (entry.body?.links.assets.block ?? [])
          .filter((asset): asset is ContentfulAsset => Boolean(asset))
          .map((asset) => [asset.sys.id, asset]),
      ),
      entries: new Map(
        [
          ...(entry.body?.links.entries.block ?? []),
          ...(entry.body?.links.entries.inline ?? []),
        ]
          .filter((item): item is ContentfulEmbeddedEntry => Boolean(item))
          .map((item) => [item.sys.id, item]),
      ),
    };

    const body = entry.body?.json
      ? contentfulToTiptap(entry.body.json, links, conversion)
      : { type: "doc", content: [{ type: "paragraph" }] };

    // Contentful let a Blog carry FAQs, but Faq hangs off Page in this schema. Rather than drop
    // them, each question becomes a heading and its answer the following block — so the content
    // survives in the locale it was written in, with no invented English section title.
    for (const faq of entry.faqCollection?.items ?? []) {
      if (!faq?.question) continue;

      body.content?.push({
        type: "heading",
        attrs: { level: 3 },
        content: [{ type: "text", text: faq.question }],
      });

      if (faq.answer?.json)
        body.content?.push(
          ...(contentfulToTiptap(faq.answer.json, links, conversion).content ??
            []),
        );

      report.faqsFolded++;
    }

    // Every one of these was written or reviewed by a human and is already live on the public site,
    // so they migrate as APPROVED — treating them as machine output would hide them after cutover.
    const translation = {
      slug: entry.slug as NonNullable<PostTranslation["slug"]>,
      title: entry.title as NonNullable<PostTranslation["title"]>,
      excerpt: entry.summary ?? entry.description ?? null,
      body: body as Prisma.InputJsonValue,
      metaTitle: entry.title,
      metaDescription: entry.description,
      status: TranslationStatus.APPROVED,
      isMachineTranslated: false,
    };

    await prisma.postTranslation.upsert({
      where: { postId_locale: { postId: post.id, locale } },
      create: { postId: post.id, locale, ...translation },
      update: translation,
    });

    report.translationsWritten++;
  }
}

async function main() {
  const isDryRun = process.argv.includes("--dry-run");

  console.log(
    `Fetching from Contentful environment "${CONTENTFUL_ENVIRONMENT}"...`,
  );
  const entries = await fetchEntries();
  console.log(`Fetched ${entries.length} blog entries`);

  const clusters = clusterByAlternates(entries);
  console.log(`Grouped into ${clusters.length} articles`);

  const slugOwners = resolveSlugOwners(entries);

  // Re-importing after Contentful has changed can regroup entries into different articles, and a
  // slug that used to belong to one post may now belong to another. Because slugs are unique per
  // locale, the old rows would collide with the new grouping — so a reset clears everything this
  // script previously created (contentfulEntryId is set) and leaves CMS-authored posts untouched.
  // A dry run must not touch data — this ran before the dry-run return below.
  if (!isDryRun && process.argv.includes("--reset")) {
    const { count } = await prisma.post.deleteMany({
      where: { contentfulEntryId: { not: null } },
    });
    console.log(`--reset: removed ${count} previously migrated posts`);
  }

  const report: MigrationReport = {
    clusters: clusters.length,
    postsWritten: 0,
    translationsWritten: 0,
    skippedNoLocale: [],
    skippedNoSlugOrTitle: [],
    droppedDuplicateLocale: [],
    droppedDuplicateSlug: [],
    clustersWithoutSource: [],
    clustersUncategorised: [],
    faqsFolded: 0,
  };
  const conversion = createConversionReport();

  if (isDryRun) {
    console.log("\n--dry-run: nothing will be written\n");
    for (const cluster of clusters) {
      const canonical = pickCanonical(cluster);
      const locales = cluster
        .map((entry) => entry.language?.code)
        .filter(Boolean)
        .sort()
        .join(",");
      console.log(
        `${canonical.slug ?? canonical.sys.id}\n  category: ${canonical.category?.slug ?? "(none)"}  author: ${canonical.author?.name ?? "(none)"}\n  ${cluster.length} entries: ${locales}`,
      );
    }
    return;
  }

  for (const cluster of clusters)
    await migrateCluster(cluster, report, conversion, slugOwners);

  console.log("\n=== migration report ===");
  console.log(`articles:            ${report.clusters}`);
  console.log(`posts written:       ${report.postsWritten}`);
  console.log(`translations written:${report.translationsWritten}`);
  console.log(`FAQs folded into bodies: ${report.faqsFolded}`);

  const list = (label: string, items: string[]) => {
    if (!items.length) return;
    console.log(`\n${label} (${items.length}):`);
    for (const item of items) console.log(`  ${item}`);
  };

  list("articles with no English source", report.clustersWithoutSource);
  list(
    `articles assigned "${FALLBACK_CATEGORY_SLUG}"`,
    report.clustersUncategorised,
  );
  list("entries dropped as duplicate locales", report.droppedDuplicateLocale);
  list(
    "entries dropped — slug already used in that locale",
    report.droppedDuplicateSlug,
  );
  list("entries skipped — no locale", report.skippedNoLocale);
  list("entries skipped — no slug or title", report.skippedNoSlugOrTitle);

  if (conversion.unhandledNodeTypes.size) {
    console.log("\nunhandled rich-text node types:");
    for (const [type, count] of conversion.unhandledNodeTypes)
      console.log(`  ${type} x${count}`);
  }
  if (conversion.missingAssets)
    console.log(
      `\nembedded assets not found in links: ${conversion.missingAssets}`,
    );
  if (conversion.missingEntries)
    console.log(
      `embedded entries not found in links: ${conversion.missingEntries}`,
    );
  if (conversion.embeddedEntries)
    console.log(
      `embedded entries converted to link paragraphs: ${conversion.embeddedEntries}`,
    );

  console.log(
    "\nImages still point at the Contentful CDN — re-hosting to S3/CloudFront is separate work.",
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
