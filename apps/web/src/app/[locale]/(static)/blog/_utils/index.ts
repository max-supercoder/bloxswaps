import { routing } from "@web/src/i18n/routing";
import type { Author } from "@web/src/lib/contentful/__generated/sdk";
import { getContentfulClient } from "@web/src/lib/contentful/contentfulClient";
import { ClientError } from "graphql-request";
import type { Route } from "next";
import { unstable_cache } from "next/cache";
import type {
  BlogCollectionItem,
  BlogPageItem,
  FeaturedBlogItem,
  RelatedPostItem,
  ResolvedArticleCta,
  ResolvedFaqItem,
  ResolvedPostAuthor,
  ResolvedPostTag,
} from "./types";

// Contentful returns UNRESOLVABLE_LINK errors (e.g. an alternate that points at an
// unpublished or deleted entry) alongside usable partial data; graphql-request
// throws on any GraphQL error. Recover the partial data so one bad link can't
// crash the page or the static build.
async function queryWithPartialData<T>(
  run: () => Promise<T>,
): Promise<T | null> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof ClientError && error.response?.data) {
      return error.response.data as T;
    }
    throw error;
  }
}

const CONTENTFUL_PAGE_SIZE = 100;
const MAX_CONTENTFUL_PAGES = 20;

// Contentful's per-request ceiling — a category/tag never links more posts than this.
const LINKED_POSTS_LIMIT = 1000;

async function fetchAllBlogPosts(locale: string, preview = false) {
  const client = getContentfulClient({ preview });
  const posts: BlogCollectionItem[] = [];
  try {
    for (let page = 0; page < MAX_CONTENTFUL_PAGES; page += 1) {
      const result = await client.GetBlogPostCollection({
        limit: CONTENTFUL_PAGE_SIZE,
        skip: page * CONTENTFUL_PAGE_SIZE,
        preview,
        locale,
      });
      const items = result.blogCollection?.items ?? [];
      posts.push(...items.filter((item) => !!item));
      if (items.length < CONTENTFUL_PAGE_SIZE) break;
    }
    return posts;
  } catch (error) {
    console.error(`Error fetching blog posts (locale: ${locale}):`, error);
    if (posts.length === 0) throw error;
    return posts;
  }
}

// A post has at most one alternate per other locale; asking for the full locale
// count keeps the hreflang set complete as locales are added.
const ALTERNATES_LIMIT = routing.locales.length;

async function fetchBlogPost(
  slug: string,
  locale: string,
): Promise<BlogPageItem | null> {
  const client = getContentfulClient({ preview: false });
  const result = await queryWithPartialData(() =>
    client.GetBlogPostBySlug({
      slug,
      preview: false,
      locale,
      alternatesLimit: ALTERNATES_LIMIT,
    }),
  );
  const post = result?.blogCollection?.items?.[0];
  return (post as BlogPageItem | null) ?? null;
}

async function fetchLatestPosts(
  locale: string,
  currentPostSlug: string,
): Promise<BlogPageItem[]> {
  const client = getContentfulClient({ preview: false });
  try {
    const result = await client.GetBlogPostCollection({
      limit: 4,
      preview: false,
      locale,
    });
    const filteredPosts =
      result.blogCollection?.items
        ?.filter((item) => item?.slug !== currentPostSlug && !!item)
        .slice(0, 3) || [];
    return filteredPosts as BlogPageItem[];
  } catch (error) {
    console.error(
      `Error fetching latest blog posts (locale: ${locale}):`,
      error,
    );
    return [];
  }
}

// The hand-picked carousel list. An unpublished or deleted article comes back as
// an unresolvable link (null item) rather than an error, so nulls are dropped;
// a mislinked post from another language is dropped too — its slug would 404 on
// this locale's /blog path.
async function fetchFeaturedPosts(
  locale: string,
  limit: number,
  preview: boolean,
): Promise<FeaturedBlogItem[]> {
  const client = getContentfulClient({ preview });
  try {
    const result = await queryWithPartialData(() =>
      client.GetFeaturedBlogPosts({ limit, preview, locale }),
    );
    const items =
      result?.blogFeaturedCollection?.items?.[0]?.articlesCollection?.items ??
      [];
    return items.filter(
      (item): item is FeaturedBlogItem =>
        !!item?.slug && item.language?.code === locale,
    );
  } catch (error) {
    console.error(`Error fetching featured posts (locale: ${locale}):`, error);
    return [];
  }
}

async function fetchAllCategories(locale: string) {
  const client = getContentfulClient({ preview: false });
  try {
    const result = await client.GetCategoryCollection({
      limit: 100,
      preview: false,
      locale,
    });
    return result.categoryCollection?.items?.filter((item) => !!item) || [];
  } catch (error) {
    console.error(`Error fetching categories (locale: ${locale}):`, error);
    return [];
  }
}

async function fetchCategory(categorySlug: string, locale: string) {
  const client = getContentfulClient({ preview: false });
  try {
    const result = await client.GetCategoryBySlug({
      slug: categorySlug,
      preview: false,
      locale,
    });
    const category = result.categoryCollection?.items?.[0];
    return category ?? null;
  } catch (error) {
    console.error(`Error fetching category:`, error);
    return null;
  }
}

const isBlogPost = <T extends object | null>(
  item: T,
): item is Extract<T, { __typename?: "Blog" }> => !!item && "language" in item;

async function fetchCategoryPostItems(
  categorySlug: string,
  locale: string,
  preview: boolean,
) {
  const client = getContentfulClient({ preview });
  try {
    const result = await client.GetBlogPostsByCategory({
      categorySlug,
      preview,
      locale,
      limit: LINKED_POSTS_LIMIT,
    });
    return (
      result.categoryCollection?.items?.[0]?.linkedFrom?.entryCollection?.items?.filter(
        isBlogPost,
      ) || []
    );
  } catch (error) {
    console.error(`Error fetching category posts:`, error);
    return [];
  }
}

async function fetchAllTags(locale: string) {
  const client = getContentfulClient({ preview: false });
  try {
    const result = await client.GetTagCollection({
      limit: 100,
      preview: false,
      locale,
    });
    return result.tagCollection?.items?.filter((item) => !!item) || [];
  } catch (error) {
    console.error(`Error fetching tags (locale: ${locale}):`, error);
    return [];
  }
}

async function fetchTag(tagSlug: string, locale: string) {
  const client = getContentfulClient({ preview: false });
  try {
    const result = await client.GetTagBySlug({
      slug: tagSlug,
      preview: false,
      locale,
    });
    return result.tagCollection?.items?.[0] ?? null;
  } catch (error) {
    console.error(`Error fetching tag ${tagSlug} (locale: ${locale}):`, error);
    return null;
  }
}

async function fetchTagPostItems(
  tagSlug: string,
  locale: string,
  preview: boolean,
) {
  const client = getContentfulClient({ preview });
  try {
    const result = await client.GetBlogPostsByTag({
      tagSlug,
      preview,
      locale,
      limit: LINKED_POSTS_LIMIT,
    });
    return (
      result.tagCollection?.items?.[0]?.linkedFrom?.entryCollection?.items?.filter(
        isBlogPost,
      ) || []
    );
  } catch (error) {
    console.error(
      `Error fetching tag posts for ${tagSlug} (locale: ${locale}):`,
      error,
    );
    return [];
  }
}

async function fetchAuthors(locale: string) {
  const client = getContentfulClient({ preview: false });
  try {
    const result = await client.GetAuthorCollection({ locale, preview: false });
    return result.authorCollection?.items?.filter((item) => !!item) || [];
  } catch (error) {
    console.error(`Error fetching authors (locale: ${locale}):`, error);
    return [];
  }
}

const REVALIDATE_PERIOD = 86400;

// The Data Cache outlives deploys, so a cached entry keeps the selection it was
// written with. Bump this whenever a cached query asks Contentful for new fields.
const QUERY_VERSION = "2";

const cachedGetAllBlogPosts = unstable_cache(
  (locale: string) => fetchAllBlogPosts(locale, false),
  ["contentful-all-blog-posts"],
  { tags: ["contentful-blog-list"], revalidate: REVALIDATE_PERIOD },
);

const cachedGetBlogPost = unstable_cache(
  fetchBlogPost,
  ["contentful-blog-post", String(ALTERNATES_LIMIT)],
  { tags: ["contentful-blog-list"], revalidate: REVALIDATE_PERIOD },
);

const cachedGetLatestPosts = unstable_cache(
  fetchLatestPosts,
  ["contentful-latest-posts"],
  { tags: ["contentful-blog-list"], revalidate: REVALIDATE_PERIOD },
);

const cachedGetFeaturedPosts = unstable_cache(
  (locale: string, limit: number) => fetchFeaturedPosts(locale, limit, false),
  ["contentful-featured-posts", QUERY_VERSION],
  { tags: ["contentful-blog-list"], revalidate: REVALIDATE_PERIOD },
);

const getAllCategories = unstable_cache(
  fetchAllCategories,
  ["contentful-all-categories"],
  { tags: ["contentful-categories"], revalidate: REVALIDATE_PERIOD },
);

const cachedGetAuthors = unstable_cache(fetchAuthors, ["contentful-authors"], {
  tags: ["contentful-authors"],
  revalidate: REVALIDATE_PERIOD,
});

const cachedGetCategory = unstable_cache(
  fetchCategory,
  ["contentful-category"],
  { tags: ["contentful-categories"], revalidate: REVALIDATE_PERIOD },
);

const cachedGetCategoryPostItems = unstable_cache(
  (categorySlug: string, locale: string) =>
    fetchCategoryPostItems(categorySlug, locale, false),
  ["contentful-category-post-items", QUERY_VERSION],
  {
    tags: ["contentful-blog-list", "contentful-categories"],
    revalidate: REVALIDATE_PERIOD,
  },
);

const getAllTags = unstable_cache(fetchAllTags, ["contentful-all-tags"], {
  tags: ["contentful-tags"],
  revalidate: REVALIDATE_PERIOD,
});

const cachedGetTag = unstable_cache(fetchTag, ["contentful-tag"], {
  tags: ["contentful-tags"],
  revalidate: REVALIDATE_PERIOD,
});

const cachedGetTagPostItems = unstable_cache(
  (tagSlug: string, locale: string) =>
    fetchTagPostItems(tagSlug, locale, false),
  ["contentful-tag-post-items", QUERY_VERSION],
  {
    tags: ["contentful-blog-list", "contentful-tags"],
    revalidate: REVALIDATE_PERIOD,
  },
);

const getAllBlogPosts = (locale: string, preview = false) =>
  preview ? fetchAllBlogPosts(locale, true) : cachedGetAllBlogPosts(locale);

const getFeaturedPosts = (locale: string, limit: number, preview = false) =>
  preview
    ? fetchFeaturedPosts(locale, limit, true)
    : cachedGetFeaturedPosts(locale, limit);

const getAuthors = async (locale: string, preview = false) => {
  if (preview) {
    const client = getContentfulClient({ preview: true });
    const result = await client.GetAuthorCollection({ locale, preview: true });
    return result.authorCollection?.items?.filter((item) => !!item) || [];
  }
  return cachedGetAuthors(locale);
};

const getBlogPost = async (
  slug: string,
  locale: string,
  preview = false,
): Promise<BlogPageItem | null> => {
  if (preview) {
    const client = getContentfulClient({ preview: true });
    const result = await queryWithPartialData(() =>
      client.GetBlogPostBySlug({
        slug,
        preview: true,
        locale,
        alternatesLimit: ALTERNATES_LIMIT,
      }),
    );
    const post = result?.blogCollection?.items?.[0];
    return (post as BlogPageItem | null) ?? null;
  }
  // A cached miss would keep a post published after that key was written 404ing
  // for a full day, so a miss is confirmed against Contentful before it counts.
  return (await cachedGetBlogPost(slug, locale)) ?? fetchBlogPost(slug, locale);
};

const getLatestPosts = async (
  locale: string,
  currentPostSlug: string,
  preview = false,
): Promise<BlogPageItem[]> => {
  if (preview) {
    const client = getContentfulClient({ preview: true });
    const result = await client.GetBlogPostCollection({
      limit: 4,
      preview: true,
      locale,
    });
    return (
      (result.blogCollection?.items
        ?.filter((item) => item?.slug !== currentPostSlug && !!item)
        .slice(0, 3) as BlogPageItem[]) || []
    );
  }
  return cachedGetLatestPosts(locale, currentPostSlug);
};

const getCategoryForLocale = async (
  categorySlug: string,
  locale: string,
  preview: boolean,
) => {
  if (preview) {
    const client = getContentfulClient({ preview: true });
    const result = await client.GetCategoryBySlug({
      slug: categorySlug,
      preview: true,
      locale,
    });
    return result.categoryCollection?.items?.[0] ?? null;
  }
  return cachedGetCategory(categorySlug, locale);
};

const getCategory = async (
  categorySlug: string,
  locale: string,
  preview = false,
) => {
  const category = await getCategoryForLocale(categorySlug, locale, preview);
  if (category || locale === routing.defaultLocale) return category;
  return getCategoryForLocale(categorySlug, routing.defaultLocale, preview);
};

const getCategoryPostItems = (
  categorySlug: string,
  locale: string,
  preview: boolean,
) =>
  preview
    ? fetchCategoryPostItems(categorySlug, locale, true)
    : cachedGetCategoryPostItems(categorySlug, locale);

const getCategoryPosts = async (
  categorySlug: string,
  locale: string,
  preview = false,
) => {
  const items = await getCategoryPostItems(categorySlug, locale, preview);
  return items.filter((item) => item.language?.code === locale);
};

const getTagForLocale = async (
  tagSlug: string,
  locale: string,
  preview: boolean,
) => {
  if (preview) {
    const client = getContentfulClient({ preview: true });
    const result = await client.GetTagBySlug({
      slug: tagSlug,
      preview: true,
      locale,
    });
    return result.tagCollection?.items?.[0] ?? null;
  }
  return cachedGetTag(tagSlug, locale);
};

const getTag = async (tagSlug: string, locale: string, preview = false) => {
  const tag = await getTagForLocale(tagSlug, locale, preview);
  if (tag || locale === routing.defaultLocale) return tag;
  return getTagForLocale(tagSlug, routing.defaultLocale, preview);
};

const getTagPostItems = (tagSlug: string, locale: string, preview: boolean) =>
  preview
    ? fetchTagPostItems(tagSlug, locale, true)
    : cachedGetTagPostItems(tagSlug, locale);

const getTagPosts = async (
  tagSlug: string,
  locale: string,
  preview = false,
) => {
  const items = await getTagPostItems(tagSlug, locale, preview);
  return items.filter((item) => item.language?.code === locale);
};

// same-category posts the sidebar "Also Read" widget lists
const RELATED_POSTS_LIMIT = 5;

const getRelatedPosts = async (
  categorySlug: string,
  currentPostSlug: string,
  locale: string,
  preview = false,
) => {
  const posts = await getCategoryPosts(categorySlug, locale, preview);
  return sortPostsByDate(
    posts.filter(
      (post): post is RelatedPostItem =>
        !!post.slug && post.slug !== currentPostSlug,
    ),
  ).slice(0, RELATED_POSTS_LIMIT);
};

export function getFaqItems(post: BlogPageItem): ResolvedFaqItem[] {
  return (post?.faqCollection?.items ?? []).filter(
    (item): item is ResolvedFaqItem => !!item?.question && !!item.answer,
  );
}

export function getArticleCta(post: BlogPageItem): ResolvedArticleCta | null {
  const entries = post?.body?.links?.entries;
  return (
    [...(entries?.block ?? []), ...(entries?.inline ?? [])].find(
      (entry): entry is ResolvedArticleCta =>
        entry?.__typename === "Cta" &&
        !!entry.title &&
        !!entry.buttonLabel &&
        !!entry.url,
    ) ?? null
  );
}

export function getPostAuthor(post: BlogPageItem): ResolvedPostAuthor | null {
  const author = post?.author;
  return author?.name ? (author as ResolvedPostAuthor) : null;
}

export function getPostTags(post: BlogPageItem): ResolvedPostTag[] {
  return (post?.tagsCollection?.items ?? []).filter(
    (item): item is ResolvedPostTag => !!item?.title && !!item.slug,
  );
}

export function authorNameToSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");
}

export function getAuthorHref(
  name: Author["name"],
  localePrefix: string,
): Route | null {
  return name
    ? (`/${localePrefix}author/${authorNameToSlug(name)}` as Route)
    : null;
}

export function sortPostsByDate<
  T extends { sys?: { firstPublishedAt?: string | null } | null },
>(posts: T[]): T[] {
  return [...posts].sort((a, b) => {
    const dateA = a?.sys?.firstPublishedAt
      ? new Date(a.sys.firstPublishedAt).getTime()
      : 0;
    const dateB = b?.sys?.firstPublishedAt
      ? new Date(b.sys.firstPublishedAt).getTime()
      : 0;
    return dateB - dateA;
  });
}

export {
  getAllBlogPosts,
  getAllCategories,
  getAllTags,
  getAuthors,
  getBlogPost,
  getCategory,
  getCategoryPosts,
  getFeaturedPosts,
  getLatestPosts,
  getRelatedPosts,
  getTag,
  getTagPosts,
};
