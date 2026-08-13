import type { Author, Category, Tag } from "@bloxswaps/database";
import type {
  AuthorResponseDto,
  CategoryResponseDto,
  OffsetPaginatedPublicPostsResponseDto,
  PublicPageResponseDto,
  PublicPostListItemResponseDto,
  PublicPostResponseDto,
  RedirectResponseDto,
  TagResponseDto,
} from "@bloxswaps/dto";
import { env } from "@web/env.mts";

// Server-side reads of published content. Kept out of lib/api/index.ts on purpose — that
// barrel is pulled into the client bundle, and these are Server Component / proxy only.

// The category endpoints include every locale's translation and let the caller pick, so one
// cached response serves all 21 locales instead of 21 near-identical ones. Typed from the
// response DTO, not the Prisma model — the DTO is what the route actually serialises.
export type CategoryWithTranslations = CategoryResponseDto;

interface ContentFetchOptions {
  tags?: string[];
  revalidate?: number;
}

// Cache tags the API's revalidation hook busts when an editor publishes. Without them a
// published post would sit behind the pages' 24h ISR window until it happened to expire.
// `tags` here is the blog's Tag model, not another kind of cache tag — the collision is only in
// the word.
export const CONTENT_TAGS = {
  posts: "content-posts",
  categories: "content-categories",
  authors: "content-authors",
  pages: "content-pages",
  tags: "content-blog-tags",
} as const;

// Publishing busts the tags above, so this is only the backstop for a revalidation call that
// never arrived. An hour keeps the API load low without letting a missed hook go unnoticed.
const CONTENT_REVALIDATE_SECONDS = 3600;

async function getContent<T>(
  path: string,
  { tags, revalidate = CONTENT_REVALIDATE_SECONDS }: ContentFetchOptions = {},
): Promise<T | null> {
  const response = await fetch(
    `${env.NEXT_PUBLIC_API_BASE_URI}/content${path}`,
    // `revalidate: 0` is Next's "don't cache this"; pairing it with force-cache is a
    // contradiction, so the uncached case opts out of the cache directive entirely.
    revalidate === 0
      ? { cache: "no-store" }
      : { cache: "force-cache", next: { revalidate, tags } },
  );

  // A missing post or page is an ordinary outcome the caller turns into notFound(); only a
  // genuine failure throws, so a broken API surfaces as an error page rather than a silent 404.
  if (response.status === 404) return null;

  if (!response.ok)
    throw new Error(
      `Failed to fetch content ${path}: ${response.status} ${response.statusText}`,
    );

  const json = (await response.json()) as { data: T };
  return json.data;
}

export const getPublishedPosts = (
  locale: PublicPostResponseDto["locale"],
  page = 1,
  pageSize = 20,
  filters: {
    categorySlug?: Category["slug"];
    authorSlug?: Author["slug"];
    tagSlug?: Tag["slug"];
  } = {},
) => {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    ...(filters.categorySlug ? { categorySlug: filters.categorySlug } : {}),
    ...(filters.authorSlug ? { authorSlug: filters.authorSlug } : {}),
    ...(filters.tagSlug ? { tagSlug: filters.tagSlug } : {}),
  });

  return getContent<OffsetPaginatedPublicPostsResponseDto>(
    `/posts/${locale}?${query}`,
    { tags: [CONTENT_TAGS.posts] },
  );
};

export const getFeaturedPosts = (locale: PublicPostResponseDto["locale"]) =>
  getContent<PublicPostListItemResponseDto[]>(`/posts/${locale}/featured`, {
    tags: [CONTENT_TAGS.posts],
  });

export const getPublishedPost = (
  locale: PublicPostResponseDto["locale"],
  slug: PublicPostResponseDto["slug"],
) =>
  getContent<PublicPostResponseDto>(
    `/posts/${locale}/${encodeURIComponent(slug)}`,
    { tags: [CONTENT_TAGS.posts] },
  );

export const getCategories = () =>
  getContent<CategoryWithTranslations[]>("/categories", {
    tags: [CONTENT_TAGS.categories],
  });

export const getCategoryBySlug = (slug: Category["slug"]) =>
  getContent<CategoryWithTranslations>(
    `/categories/${encodeURIComponent(slug)}`,
    { tags: [CONTENT_TAGS.categories] },
  );

export const getTags = () =>
  getContent<TagResponseDto[]>("/tags", { tags: [CONTENT_TAGS.tags] });

export const getTagBySlug = (slug: Tag["slug"]) =>
  getContent<TagResponseDto>(`/tags/${encodeURIComponent(slug)}`, {
    tags: [CONTENT_TAGS.tags],
  });

export const getAuthors = () =>
  getContent<AuthorResponseDto[]>("/authors", { tags: [CONTENT_TAGS.authors] });

export const getAuthorBySlug = (slug: Author["slug"]) =>
  getContent<AuthorResponseDto>(`/authors/${encodeURIComponent(slug)}`, {
    tags: [CONTENT_TAGS.authors],
  });

/**
 * CMS page content is an override on top of copy the route already ships with, so an unreachable
 * API degrades to that copy rather than taking the page down — unlike a blog post, where there is
 * nothing to fall back to and an error page is the honest outcome.
 */
export const getPageContent = async (
  path: PublicPageResponseDto["path"],
  locale: PublicPostResponseDto["locale"],
) => {
  try {
    return await getContent<PublicPageResponseDto>(
      `/pages?path=${encodeURIComponent(path)}&locale=${locale}`,
      { tags: [CONTENT_TAGS.pages] },
    );
  } catch (error) {
    console.error(
      `CMS page ${path} unavailable, using the shipped copy`,
      error,
    );
    return null;
  }
};

// Uncached and untagged: a redirect is read precisely because a URL just changed, and it is only
// ever hit on a 404, so there is no traffic to protect and stale data here sends readers nowhere.
export const getRedirect = (path: string) =>
  getContent<RedirectResponseDto>(
    `/redirects?path=${encodeURIComponent(path)}`,
    {
      revalidate: 0,
    },
  );
