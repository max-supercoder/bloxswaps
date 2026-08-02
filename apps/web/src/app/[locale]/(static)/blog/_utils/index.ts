import { routing } from "@web/src/i18n/routing";
import { getContentfulClient } from "@web/src/lib/contentful/contentfulClient";
import { ClientError } from "graphql-request";
import { unstable_cache } from "next/cache";
import type {
  BlogCollectionItem,
  BlogPageItem,
  FeaturedBlogItem,
  RelatedPostItem,
  ResolvedFaqItem,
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

// linkedFrom can't filter linked entries by locale, so fetch all posts at the
// default locale once and let callers scope/dedupe by the page locale.
async function fetchCategoryPostItems(categorySlug: string, preview: boolean) {
  const client = getContentfulClient({ preview });
  try {
    const result = await client.GetBlogPostsByCategory({
      categorySlug,
      preview,
      locale: routing.defaultLocale,
      limit: 1000,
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

const cachedGetAllBlogPosts = unstable_cache(
  (locale: string) => fetchAllBlogPosts(locale, false),
  ["contentful-all-blog-posts"],
  { tags: ["contentful-blog-list"], revalidate: REVALIDATE_PERIOD },
);

const cachedGetBlogPost = unstable_cache(
  (slug: string, locale: string) => fetchBlogPost(slug, locale),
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
  ["contentful-featured-posts"],
  { tags: ["contentful-blog-list"], revalidate: REVALIDATE_PERIOD },
);

const cachedGetAllCategories = unstable_cache(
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
  (categorySlug: string) => fetchCategoryPostItems(categorySlug, false),
  ["contentful-category-post-items"],
  {
    tags: ["contentful-blog-list", "contentful-categories"],
    revalidate: REVALIDATE_PERIOD,
  },
);

const getAllCategories = (locale: string) => cachedGetAllCategories(locale);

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
  return cachedGetBlogPost(slug, locale);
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

const getCategoryPostItems = (categorySlug: string, preview: boolean) =>
  preview
    ? fetchCategoryPostItems(categorySlug, true)
    : cachedGetCategoryPostItems(categorySlug);

const getCategoryPosts = async (
  categorySlug: string,
  locale: string,
  preview = false,
) => {
  const items = await getCategoryPostItems(categorySlug, preview);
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

const getCategoryPostLocales = async (categorySlug: string) => {
  const items = await getCategoryPostItems(categorySlug, false);
  return [
    ...new Set(
      items.flatMap((item) =>
        item.language?.code ? [item.language.code] : [],
      ),
    ),
  ];
};

export function getFaqItems(post: BlogPageItem): ResolvedFaqItem[] {
  return (post?.faqCollection?.items ?? []).filter(
    (item): item is ResolvedFaqItem => !!item?.question && !!item.answer,
  );
}

export function authorNameToSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");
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
  getAuthors,
  getBlogPost,
  getCategory,
  getCategoryPostLocales,
  getCategoryPosts,
  getFeaturedPosts,
  getLatestPosts,
  getRelatedPosts,
};
