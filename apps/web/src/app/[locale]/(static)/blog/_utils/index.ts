import { getContentfulClient } from "@web/src/lib/contentful/contentfulClient";
import { unstable_cache } from "next/cache";
import type { BlogPageItem } from "./types";

async function fetchAllBlogPosts(locale: string) {
  const client = getContentfulClient({ preview: false });
  try {
    const result = await client.GetBlogPostCollection({
      limit: 100,
      preview: false,
      locale,
    });
    return result.blogCollection?.items?.filter((item) => !!item) || [];
  } catch (error) {
    console.error(`Error fetching blog posts (locale: ${locale}):`, error);
    return [];
  }
}

async function fetchBlogPost(
  slug: string,
  locale: string,
): Promise<BlogPageItem | null> {
  const client = getContentfulClient({ preview: false });
  const result = await client.GetBlogPostBySlug({
    slug,
    preview: false,
    locale,
  });
  const post = result.blogCollection?.items?.[0];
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

async function fetchCategoryPosts(categorySlug: string, locale: string) {
  const client = getContentfulClient({ preview: false });
  try {
    const result = await client.GetBlogPostsByCategory({
      categorySlug,
      preview: false,
      locale,
      limit: 1000,
    });
    return (
      result.categoryCollection?.items?.[0]?.linkedFrom?.entryCollection
        ?.items || []
    );
  } catch (error) {
    console.error(`Error fetching category posts:`, error);
    return [];
  }
}

const REVALIDATE_PERIOD = 86400;

const cachedGetAllBlogPosts = unstable_cache(
  fetchAllBlogPosts,
  ["contentful-all-blog-posts"],
  { tags: ["contentful-blog-list"], revalidate: REVALIDATE_PERIOD },
);

const cachedGetBlogPost = unstable_cache(
  (slug: string, locale: string) => fetchBlogPost(slug, locale),
  ["contentful-blog-post"],
  { tags: ["contentful-blog-list"], revalidate: REVALIDATE_PERIOD },
);

const cachedGetLatestPosts = unstable_cache(
  fetchLatestPosts,
  ["contentful-latest-posts"],
  { tags: ["contentful-blog-list"], revalidate: REVALIDATE_PERIOD },
);

const cachedGetCategory = unstable_cache(
  fetchCategory,
  ["contentful-category"],
  { tags: ["contentful-categories"], revalidate: REVALIDATE_PERIOD },
);

const cachedGetCategoryPosts = unstable_cache(
  fetchCategoryPosts,
  ["contentful-category-posts"],
  {
    tags: ["contentful-blog-list", "contentful-categories"],
    revalidate: REVALIDATE_PERIOD,
  },
);

const getAllBlogPosts = async (locale: string, preview = false) => {
  if (preview) {
    const client = getContentfulClient({ preview: true });
    const result = await client.GetBlogPostCollection({
      limit: 100,
      preview: true,
      locale,
    });
    return result.blogCollection?.items?.filter((item) => !!item) || [];
  }
  return cachedGetAllBlogPosts(locale);
};

const getBlogPost = async (
  slug: string,
  locale: string,
  preview = false,
): Promise<BlogPageItem | null> => {
  if (preview) {
    const client = getContentfulClient({ preview: true });
    const result = await client.GetBlogPostBySlug({
      slug,
      preview: true,
      locale,
    });
    const post = result.blogCollection?.items?.[0];
    return (post as BlogPageItem | null) ?? null;
  }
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

const getCategory = async (
  categorySlug: string,
  locale: string,
  preview = false,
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

const getCategoryPosts = async (
  categorySlug: string,
  locale: string,
  preview = false,
) => {
  if (preview) {
    const client = getContentfulClient({ preview: true });
    const result = await client.GetBlogPostsByCategory({
      categorySlug,
      preview: true,
      locale,
      limit: 1000,
    });
    return (
      result.categoryCollection?.items?.[0]?.linkedFrom?.entryCollection
        ?.items || []
    );
  }
  return cachedGetCategoryPosts(categorySlug, locale);
};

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
  getBlogPost,
  getCategory,
  getCategoryPosts,
  getLatestPosts,
};
