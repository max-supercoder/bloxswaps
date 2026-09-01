import {
  type ContentPost,
  type ContentPostCard,
  type ContentPostList,
  defaultLocale,
  pickByLocale,
  toAuthor,
  toBanner,
  toCategorySummary,
  toTagSummary,
} from "@bloxswaps/common";
import type {
  Author,
  Category,
  Post,
  PostTranslation,
  Tag,
} from "@cms/generated/client";
import {
  ContentStatus,
  type Prisma,
  TranslationStatus,
} from "@cms/generated/client";
import { prisma } from "@cms/lib/db";
import { publicFaqInclude, toPublicFaqs } from "./faqs";
import { getContentSetting } from "./settings";

// Translations safe to serve publicly — machine output must be approved first.
const PUBLIC_TRANSLATION_STATUS = TranslationStatus.APPROVED;

/// Every post has an English source; other locales fall back to it rather than 404.
// The byline is ordered by `position`, 0 being the lead author.
export const BYLINE_INCLUDE = {
  orderBy: { position: "asc" },
  include: { author: true },
} as const;

const publicWhere = (
  locale: PostTranslation["locale"],
): Prisma.PostWhereInput => ({
  status: ContentStatus.PUBLISHED,
  // Both locales — an English-only post still belongs in the list; `pickByLocale` chooses between them.
  translations: {
    some: {
      locale: { in: [locale, defaultLocale] },
      status: PUBLIC_TRANSLATION_STATUS,
    },
  },
});

/**
 * Cards render a title and an excerpt, never an article. Selecting the columns keeps a Tiptap
 * document per post out of the query — the blog index reads the whole catalogue, so including
 * bodies means megabytes off the database that the response then throws away.
 */
const publicCardInclude = (locale: PostTranslation["locale"]) => ({
  authors: BYLINE_INCLUDE,
  category: true,
  translations: {
    where: {
      locale: { in: [locale, defaultLocale] },
      status: PUBLIC_TRANSLATION_STATUS,
    },
    select: { locale: true, slug: true, title: true, excerpt: true },
  },
});

/**
 * Callers want the authors themselves, not the join rows that carry their order. Flattening here
 * keeps `position` an implementation detail of the byline.
 */
function flattenByline<T extends { authors: { author: Author }[] }>(post: T) {
  return { ...post, authors: post.authors.map(({ author }) => author) };
}

type CardTranslation = Pick<
  PostTranslation,
  "locale" | "slug" | "title" | "excerpt"
>;

type PostCard = Post & {
  authors: Author[];
  category: Category;
  translations: CardTranslation[];
};

/**
 * The fields a card and an article have in common. Editorial columns (status, reviewer,
 * machine-translation flags) are dropped here, so they cannot leak.
 */
const cardFields = (
  post: Post & { authors: Author[]; category: Category },
  translation: CardTranslation,
): ContentPostCard => ({
  id: post.id,
  locale: translation.locale,
  slug: translation.slug,
  title: translation.title,
  excerpt: translation.excerpt,
  featuredImageUrl: post.featuredImageUrl,
  featuredImageAlt: post.featuredImageAlt,
  isFeatured: post.isFeatured,
  publishedAt: post.publishedAt,
  authors: post.authors.map(toAuthor),
  category: toCategorySummary(post.category),
});

/// Flattens a post onto one locale for a blog card. Null when it has no copy in that locale or English.
function toPublicPostCard(
  post: PostCard,
  locale: PostTranslation["locale"],
): ContentPostCard | null {
  const translation = pickByLocale(post.translations, locale);
  if (!translation) return null;

  return cardFields(post, translation);
}

export interface PublicPostFilters {
  categorySlug?: Category["slug"];
  authorSlug?: Author["slug"];
  tagSlug?: Tag["slug"];
}

export async function listPublishedPosts(
  locale: PostTranslation["locale"],
  { page, pageSize }: { page: number; pageSize: number },
  { categorySlug, authorSlug, tagSlug }: PublicPostFilters = {},
): Promise<ContentPostList> {
  const where: Prisma.PostWhereInput = {
    ...publicWhere(locale),
    ...(categorySlug ? { category: { slug: categorySlug } } : {}),
    ...(authorSlug
      ? { authors: { some: { author: { slug: authorSlug } } } }
      : {}),
    ...(tagSlug ? { tags: { some: { slug: tagSlug } } } : {}),
  };

  const [items, total] = await prisma.$transaction([
    prisma.post.findMany({
      where,
      orderBy: { publishedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: publicCardInclude(locale),
    }),
    prisma.post.count({ where }),
  ]);

  return {
    items: items.flatMap(
      (post) => toPublicPostCard(flattenByline(post), locale) ?? [],
    ),
    meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) },
  };
}

export async function listFeaturedPosts(
  locale: PostTranslation["locale"],
  take: number,
): Promise<ContentPostCard[]> {
  const posts = await prisma.post.findMany({
    where: { ...publicWhere(locale), isFeatured: true },
    orderBy: { publishedAt: "desc" },
    take,
    include: publicCardInclude(locale),
  });

  return posts.flatMap(
    (post) => toPublicPostCard(flattenByline(post), locale) ?? [],
  );
}

/// Null when the post has no approved translation in that locale — the route turns it into a 404.
export async function getPublishedPost(
  locale: PostTranslation["locale"],
  slug: PostTranslation["slug"],
): Promise<ContentPost | null> {
  const [post, faqSchema] = await Promise.all([
    prisma.post.findFirst({
      where: {
        status: ContentStatus.PUBLISHED,
        translations: {
          some: { locale, slug, status: PUBLIC_TRANSLATION_STATUS },
        },
      },
      include: {
        authors: BYLINE_INCLUDE,
        category: true,
        tags: true,
        banners: true,
        faqs: publicFaqInclude(locale),
        // Only the locale being served — the others are read as slugs below.
        translations: { where: { locale, status: PUBLIC_TRANSLATION_STATUS } },
      },
    }),
    getContentSetting("content.faqSchema"),
  ]);
  if (!post) return null;

  // hreflang needs every locale's slug and none of their bodies. Including the other translations
  // above would load 20 Tiptap documents to print a list of URLs.
  const alternates = await prisma.postTranslation.findMany({
    where: { postId: post.id, status: PUBLIC_TRANSLATION_STATUS },
    select: { locale: true, slug: true },
  });

  const flattened = flattenByline(post);
  const translation = pickByLocale(flattened.translations, locale);
  if (!translation) return null;

  return {
    ...cardFields(flattened, translation),
    body: translation.body,
    metaTitle: translation.metaTitle,
    metaDescription: translation.metaDescription,
    tags: flattened.tags.map(toTagSummary),
    banners: flattened.banners.map(toBanner),
    alternates,
    faqSchema,
    faqHeading: translation.faqHeading,
    faqs: toPublicFaqs(flattened.faqs, locale),
  };
}
