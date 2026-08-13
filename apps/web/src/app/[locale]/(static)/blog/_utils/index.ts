import type {
  Author,
  Category,
  CategoryTranslation,
  Tag,
} from "@bloxswaps/database";
import type {
  PublicPostListItemResponseDto,
  PublicPostResponseDto,
} from "@bloxswaps/dto";
import { routing } from "@web/src/i18n/routing";
import {
  type CategoryWithTranslations,
  getFeaturedPosts as fetchFeaturedPosts,
  getCategories,
  getCategoryBySlug,
  getPublishedPost,
  getPublishedPosts,
  getTags,
} from "@web/src/lib/api/public-content";

// The API caps a page at 100. Fetching in pages keeps the whole catalogue available to the index
// and search without assuming it stays small.
const PAGE_SIZE = 100;

// Same-category posts the sidebar "Also Read" widget lists.
const RELATED_POSTS_LIMIT = 5;

export type BlogPostCard = PublicPostListItemResponseDto;
export type BlogPost = PublicPostResponseDto;

/** A category flattened to one locale, falling back to the default locale's copy. */
export interface LocalisedCategory {
  id: CategoryWithTranslations["id"];
  slug: CategoryWithTranslations["slug"];
  game: CategoryWithTranslations["game"];
  featuredImageUrl: CategoryWithTranslations["featuredImageUrl"];
  iconUrl: CategoryWithTranslations["iconUrl"];
  name: CategoryTranslation["name"];
  pageDescription: CategoryTranslation["pageDescription"];
  metaTitle: CategoryTranslation["metaTitle"];
  metaDescription: CategoryTranslation["metaDescription"];
}

// publishedAt is a Prisma DateTime on the DTO but reaches the browser as an ISO string, and the
// card/carousel components take the string. One place converts so the pages don't each re-cast.
export const isoDate = (value: BlogPostCard["publishedAt"]) =>
  value ? new Date(value).toISOString() : null;

function localiseCategory(
  category: CategoryWithTranslations,
  locale: CategoryTranslation["locale"],
): LocalisedCategory {
  const translation =
    category.translations.find((item) => item.locale === locale) ??
    category.translations.find((item) => item.locale === routing.defaultLocale);

  return {
    id: category.id,
    slug: category.slug,
    game: category.game,
    featuredImageUrl: category.featuredImageUrl,
    iconUrl: category.iconUrl,
    // The game name is the honest fallback for a locale nobody has translated yet — better than
    // showing an empty heading, and visibly untranslated so it gets noticed.
    name: translation?.name ?? category.game,
    pageDescription: translation?.pageDescription ?? null,
    metaTitle: translation?.metaTitle ?? null,
    metaDescription: translation?.metaDescription ?? null,
  };
}

/** Walks the paginated endpoint to the end. The API caps a page at 100. */
async function fetchAllPages(
  locale: BlogPost["locale"],
  filters: Parameters<typeof getPublishedPosts>[3] = {},
): Promise<BlogPostCard[]> {
  const posts: BlogPostCard[] = [];

  for (let page = 1; ; page++) {
    const result = await getPublishedPosts(locale, page, PAGE_SIZE, filters);
    if (!result?.items.length) break;

    posts.push(...result.items);
    if (result.items.length < PAGE_SIZE) break;
  }

  return posts;
}

const getAllBlogPosts = (locale: BlogPost["locale"]) => fetchAllPages(locale);

const getAuthorPosts = (
  authorSlug: Author["slug"],
  locale: BlogPost["locale"],
) => fetchAllPages(locale, { authorSlug });

const getBlogPost = (slug: BlogPost["slug"], locale: BlogPost["locale"]) =>
  getPublishedPost(locale, slug);

const getFeaturedPosts = async (locale: BlogPost["locale"], limit: number) =>
  (await fetchFeaturedPosts(locale))?.slice(0, limit) ?? [];

const getAllCategories = async (locale: CategoryTranslation["locale"]) =>
  ((await getCategories()) ?? []).map((category) =>
    localiseCategory(category, locale),
  );

const getCategory = async (
  categorySlug: Category["slug"],
  locale: CategoryTranslation["locale"],
) => {
  const category = await getCategoryBySlug(categorySlug);
  return category ? localiseCategory(category, locale) : null;
};

const getCategoryPosts = (
  categorySlug: Category["slug"],
  locale: BlogPost["locale"],
) => fetchAllPages(locale, { categorySlug });

// A tag's name and slug are locale-independent, so unlike a category there is nothing to localise
// — one fetch serves every locale's page.
const getAllTags = async () => (await getTags()) ?? [];

const getTagPosts = (tagSlug: Tag["slug"], locale: BlogPost["locale"]) =>
  fetchAllPages(locale, { tagSlug });

/**
 * The sidebar lists five, so this reads one page rather than the whole category. The endpoint
 * orders by publishedAt desc, and one extra covers the current post being in the page.
 */
const getRelatedPosts = async (
  categorySlug: Category["slug"],
  currentPostSlug: BlogPost["slug"],
  locale: BlogPost["locale"],
) => {
  const result = await getPublishedPosts(locale, 1, RELATED_POSTS_LIMIT + 1, {
    categorySlug,
  });

  return (result?.items ?? [])
    .filter((post) => post.slug !== currentPostSlug)
    .slice(0, RELATED_POSTS_LIMIT);
};

export function sortPostsByDate<
  T extends { publishedAt: Date | string | null },
>(posts: T[]): T[] {
  const time = (value: T["publishedAt"]) =>
    value ? new Date(value).getTime() : 0;

  return [...posts].sort((a, b) => time(b.publishedAt) - time(a.publishedAt));
}

export {
  getAllBlogPosts,
  getAllCategories,
  getAuthorPosts,
  getBlogPost,
  getCategory,
  getCategoryPosts,
  getAllTags,
  getTagPosts,
  getFeaturedPosts,
  getRelatedPosts,
};
