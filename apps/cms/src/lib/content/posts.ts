import type {
  Author,
  Banner,
  Category,
  Post,
  PostTranslation,
  Tag,
} from "../../../generated/client";
import {
  ContentStatus,
  type Prisma,
  TranslationStatus,
} from "../../../generated/client";
import { prisma } from "../db";

// Translations safe to serve publicly — machine output must be approved first.
const PUBLIC_TRANSLATION_STATUS = TranslationStatus.APPROVED;

/// Every post has an English source; other locales fall back to it rather than 404.
const DEFAULT_LOCALE = "en";

// The byline is ordered by `position`, 0 being the lead author.
const BYLINE_INCLUDE = {
  orderBy: { position: "asc" },
  include: { author: true },
} as const;

const publicWhere = (
  locale: PostTranslation["locale"],
): Prisma.PostWhereInput => ({
  status: ContentStatus.PUBLISHED,
  translations: { some: { locale, status: PUBLIC_TRANSLATION_STATUS } },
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
    where: { locale, status: PUBLIC_TRANSLATION_STATUS },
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

/// Prefers the requested locale, falling back to the English source.
const pick = <T extends { locale: string }>(rows: T[], locale: string) =>
  rows.find((row) => row.locale === locale) ??
  rows.find((row) => row.locale === DEFAULT_LOCALE);

// The nested shapes below are hand-listed because this app has no serializer stripping columns for
// it. Adding a column to a model must not silently widen the public contract.
const toAuthor = (author: Author) => ({
  id: author.id,
  slug: author.slug,
  name: author.name,
  title: author.title,
  bio: author.bio,
  avatarUrl: author.avatarUrl,
  socialLinks: author.socialLinks,
});

const toCategory = (category: Category) => ({
  id: category.id,
  slug: category.slug,
  game: category.game,
  featuredImageUrl: category.featuredImageUrl,
  iconUrl: category.iconUrl,
});

const toTag = (tag: Tag) => ({ id: tag.id, slug: tag.slug, name: tag.name });

const toBanner = (banner: Banner) => ({
  id: banner.id,
  anchorText: banner.anchorText,
  linkUrl: banner.linkUrl,
  imageUrl: banner.imageUrl,
  heading: banner.heading,
  body: banner.body,
});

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
) => ({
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
  category: toCategory(post.category),
});

/// Flattens a post onto one locale for a blog card. Null when it has no copy in that locale.
function toPublicPostCard(post: PostCard, locale: PostTranslation["locale"]) {
  const translation = pick(post.translations, locale);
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
) {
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
) {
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
) {
  const post = await prisma.post.findFirst({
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
      // Only the locale being served — the others are read as slugs below.
      translations: { where: { locale, status: PUBLIC_TRANSLATION_STATUS } },
    },
  });
  if (!post) return null;

  // hreflang needs every locale's slug and none of their bodies. Including the other translations
  // above would load 20 Tiptap documents to print a list of URLs.
  const alternates = await prisma.postTranslation.findMany({
    where: { postId: post.id, status: PUBLIC_TRANSLATION_STATUS },
    select: { locale: true, slug: true },
  });

  const flattened = flattenByline(post);
  const translation = pick(flattened.translations, locale);
  if (!translation) return null;

  return {
    ...cardFields(flattened, translation),
    body: translation.body,
    metaTitle: translation.metaTitle,
    metaDescription: translation.metaDescription,
    tags: flattened.tags.map(toTag),
    banners: flattened.banners.map(toBanner),
    alternates,
  };
}
