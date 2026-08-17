"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@bloxswaps/common");
const database_1 = require("@bloxswaps/database");
const client_1 = require("@bloxswaps/database/client");
const contentful_to_tiptap_1 = require("./contentful-to-tiptap");
const CONTENTFUL_ENVIRONMENT = "master";
const PAGE_SIZE = 10;
const ALTERNATES_LIMIT = 30;
const SOURCE_LOCALE = "en";
const FALLBACK_CATEGORY_SLUG = "uncategorised";
const FALLBACK_CATEGORY_GAME = "Uncategorised";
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
function requireEnv(key) {
    const value = process.env[key];
    if (!value)
        throw new Error(`${key} is not set — add it to apps/api/.env`);
    return value;
}
async function fetchEntries() {
    const spaceId = requireEnv("CONTENTFUL_SPACE_ID");
    const accessToken = requireEnv("CONTENTFUL_ACCESS_TOKEN");
    const endpoint = `https://graphql.contentful.com/content/v1/spaces/${spaceId}/environments/${CONTENTFUL_ENVIRONMENT}`;
    const entries = [];
    for (let skip = 0;; skip += PAGE_SIZE) {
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
            throw new Error(`Contentful returned ${response.status} fetching entries at skip=${skip}`);
        const payload = await response.json();
        if (payload.errors)
            throw new Error(`Contentful GraphQL errors: ${JSON.stringify(payload.errors)}`);
        const page = (payload.data?.blogCollection?.items ?? []).filter(Boolean);
        entries.push(...page);
        if (page.length < PAGE_SIZE)
            break;
    }
    return entries;
}
function clusterByAlternates(entries) {
    const parent = new Map();
    const find = (id) => {
        if (!parent.has(id))
            parent.set(id, id);
        let root = id;
        while (parent.get(root) !== root)
            root = parent.get(root);
        while (parent.get(id) !== root) {
            const next = parent.get(id);
            parent.set(id, root);
            id = next;
        }
        return root;
    };
    const union = (a, b) => {
        const rootA = find(a);
        const rootB = find(b);
        if (rootA !== rootB)
            parent.set(rootA, rootB);
    };
    const byId = new Map(entries.map((entry) => [entry.sys.id, entry]));
    for (const entry of entries) {
        find(entry.sys.id);
        for (const alternate of entry.alternatesCollection?.items ?? []) {
            if (alternate?.sys.id && byId.has(alternate.sys.id))
                union(entry.sys.id, alternate.sys.id);
        }
    }
    const clusters = new Map();
    for (const entry of entries) {
        const root = find(entry.sys.id);
        const cluster = clusters.get(root);
        if (cluster)
            cluster.push(entry);
        else
            clusters.set(root, [entry]);
    }
    return [...clusters.values()];
}
const publishedTime = (entry) => new Date(entry.sys.firstPublishedAt ?? 0).getTime();
const pickCanonical = (cluster) => cluster.find((entry) => entry.language?.code === SOURCE_LOCALE) ??
    [...cluster].sort((a, b) => publishedTime(a) - publishedTime(b))[0];
function bioDocument(bio) {
    const paragraphs = (bio ?? "")
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean);
    if (!paragraphs.length)
        return null;
    return {
        type: "doc",
        content: paragraphs.map((text) => ({
            type: "paragraph",
            content: [{ type: "text", text }],
        })),
    };
}
async function resolveAuthor(entry) {
    const name = entry.author?.name;
    if (!name)
        throw new Error(`Entry ${entry.sys.id} has no author`);
    const slug = (0, common_1.slugifyName)(name);
    const fields = {
        name,
        title: entry.author?.jobTitle ?? null,
        bio: bioDocument(entry.author?.bio),
        avatarUrl: entry.author?.profileImage?.url ?? null,
        socialLinks: (entry.author?.socialLinks ?? [])
            .filter((link) => Boolean(link))
            .map((url) => ({ label: "", url })),
    };
    const author = await client_1.prisma.author.upsert({
        where: { slug },
        create: { slug, ...fields },
        update: fields,
    });
    return author.id;
}
async function resolveCategory(entry) {
    const slug = entry.category?.slug ?? FALLBACK_CATEGORY_SLUG;
    const game = entry.category?.title ?? FALLBACK_CATEGORY_GAME;
    const fields = {
        game,
        featuredImageUrl: entry.category?.featuredImage?.url ?? null,
        iconUrl: entry.category?.featureIcon?.url ?? null,
    };
    const category = await client_1.prisma.category.upsert({
        where: { slug },
        create: { slug, ...fields },
        update: fields,
    });
    await client_1.prisma.categoryTranslation.upsert({
        where: {
            categoryId_locale: { categoryId: category.id, locale: SOURCE_LOCALE },
        },
        create: { categoryId: category.id, locale: SOURCE_LOCALE, name: game },
        update: {},
    });
    return category.id;
}
function resolveSlugOwners(entries) {
    const owners = new Map();
    for (const entry of entries) {
        if (!entry.language?.code || !entry.slug)
            continue;
        const key = `${entry.language.code}::${entry.slug}`;
        const incumbent = entries.find((item) => item.sys.id === owners.get(key));
        if (!incumbent || publishedTime(entry) > publishedTime(incumbent))
            owners.set(key, entry.sys.id);
    }
    return owners;
}
async function migrateCluster(cluster, report, conversion, slugOwners) {
    const canonical = pickCanonical(cluster);
    if (!cluster.some((entry) => entry.language?.code === SOURCE_LOCALE))
        report.clustersWithoutSource.push(`${canonical.slug ?? canonical.sys.id} (${canonical.language?.code})`);
    if (!canonical.category?.slug)
        report.clustersUncategorised.push(canonical.slug ?? canonical.sys.id);
    const [authorId, categoryId] = await Promise.all([
        resolveAuthor(canonical),
        resolveCategory(canonical),
    ]);
    const post = await client_1.prisma.post.upsert({
        where: { contentfulEntryId: canonical.sys.id },
        create: {
            status: database_1.ContentStatus.PUBLISHED,
            publishedAt: canonical.sys.firstPublishedAt
                ? new Date(canonical.sys.firstPublishedAt)
                : new Date(),
            featuredImageUrl: canonical.image?.url ?? null,
            featuredImageAlt: canonical.image?.description ?? canonical.image?.title ?? null,
            authorId,
            categoryId,
            contentfulEntryId: canonical.sys.id,
        },
        update: {
            featuredImageUrl: canonical.image?.url ?? null,
            featuredImageAlt: canonical.image?.description ?? canonical.image?.title ?? null,
            authorId,
            categoryId,
        },
    });
    report.postsWritten++;
    const byLocale = new Map();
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
        const loser = publishedTime(entry) > publishedTime(existing) ? existing : entry;
        const winner = loser === existing ? entry : existing;
        byLocale.set(locale, winner);
        report.droppedDuplicateLocale.push(`${loser.sys.id} (${locale}, ${loser.slug}) superseded by ${winner.sys.id}`);
    }
    for (const [locale, entry] of byLocale) {
        const slugKey = `${locale}::${entry.slug}`;
        if (slugOwners.get(slugKey) !== entry.sys.id) {
            report.droppedDuplicateSlug.push(`${entry.sys.id} (${slugKey}) — slug already owned by ${slugOwners.get(slugKey)}`);
            continue;
        }
        const links = {
            assets: new Map((entry.body?.links.assets.block ?? [])
                .filter((asset) => Boolean(asset))
                .map((asset) => [asset.sys.id, asset])),
            entries: new Map([
                ...(entry.body?.links.entries.block ?? []),
                ...(entry.body?.links.entries.inline ?? []),
            ]
                .filter((item) => Boolean(item))
                .map((item) => [item.sys.id, item])),
        };
        const body = entry.body?.json
            ? (0, contentful_to_tiptap_1.contentfulToTiptap)(entry.body.json, links, conversion)
            : { type: "doc", content: [{ type: "paragraph" }] };
        for (const faq of entry.faqCollection?.items ?? []) {
            if (!faq?.question)
                continue;
            body.content?.push({
                type: "heading",
                attrs: { level: 3 },
                content: [{ type: "text", text: faq.question }],
            });
            if (faq.answer?.json)
                body.content?.push(...((0, contentful_to_tiptap_1.contentfulToTiptap)(faq.answer.json, links, conversion).content ??
                    []));
            report.faqsFolded++;
        }
        const translation = {
            slug: entry.slug,
            title: entry.title,
            excerpt: entry.summary ?? entry.description ?? null,
            body: body,
            metaTitle: entry.title,
            metaDescription: entry.description,
            status: database_1.TranslationStatus.APPROVED,
            isMachineTranslated: false,
        };
        await client_1.prisma.postTranslation.upsert({
            where: { postId_locale: { postId: post.id, locale } },
            create: { postId: post.id, locale, ...translation },
            update: translation,
        });
        report.translationsWritten++;
    }
}
async function main() {
    const isDryRun = process.argv.includes("--dry-run");
    console.log(`Fetching from Contentful environment "${CONTENTFUL_ENVIRONMENT}"...`);
    const entries = await fetchEntries();
    console.log(`Fetched ${entries.length} blog entries`);
    const clusters = clusterByAlternates(entries);
    console.log(`Grouped into ${clusters.length} articles`);
    const slugOwners = resolveSlugOwners(entries);
    if (process.argv.includes("--reset")) {
        const { count } = await client_1.prisma.post.deleteMany({
            where: { contentfulEntryId: { not: null } },
        });
        console.log(`--reset: removed ${count} previously migrated posts`);
    }
    const report = {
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
    const conversion = (0, contentful_to_tiptap_1.createConversionReport)();
    if (isDryRun) {
        console.log("\n--dry-run: nothing will be written\n");
        for (const cluster of clusters) {
            const canonical = pickCanonical(cluster);
            const locales = cluster
                .map((entry) => entry.language?.code)
                .filter(Boolean)
                .sort()
                .join(",");
            console.log(`${canonical.slug ?? canonical.sys.id}\n  category: ${canonical.category?.slug ?? "(none)"}  author: ${canonical.author?.name ?? "(none)"}\n  ${cluster.length} entries: ${locales}`);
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
    const list = (label, items) => {
        if (!items.length)
            return;
        console.log(`\n${label} (${items.length}):`);
        for (const item of items)
            console.log(`  ${item}`);
    };
    list("articles with no English source", report.clustersWithoutSource);
    list(`articles assigned "${FALLBACK_CATEGORY_SLUG}"`, report.clustersUncategorised);
    list("entries dropped as duplicate locales", report.droppedDuplicateLocale);
    list("entries dropped — slug already used in that locale", report.droppedDuplicateSlug);
    list("entries skipped — no locale", report.skippedNoLocale);
    list("entries skipped — no slug or title", report.skippedNoSlugOrTitle);
    if (conversion.unhandledNodeTypes.size) {
        console.log("\nunhandled rich-text node types:");
        for (const [type, count] of conversion.unhandledNodeTypes)
            console.log(`  ${type} x${count}`);
    }
    if (conversion.missingAssets)
        console.log(`\nembedded assets not found in links: ${conversion.missingAssets}`);
    if (conversion.missingEntries)
        console.log(`embedded entries not found in links: ${conversion.missingEntries}`);
    if (conversion.embeddedEntries)
        console.log(`embedded entries converted to link paragraphs: ${conversion.embeddedEntries}`);
    console.log("\nImages still point at the Contentful CDN — re-hosting to S3/CloudFront is separate work.");
}
main()
    .catch((error) => {
    console.error(error);
    process.exitCode = 1;
})
    .finally(() => client_1.prisma.$disconnect());
//# sourceMappingURL=migrate-contentful.js.map