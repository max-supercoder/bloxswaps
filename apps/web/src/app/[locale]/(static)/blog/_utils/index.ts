import { getContentfulClient } from "@web/src/lib/contentful/contentfulClient";
import { cache } from "react";
import type { BlogPageItem } from "./types";

const getAllBlogPosts = cache(async (locale: string, preview = false) => {
  const client = getContentfulClient({ preview });
  try {
    const result = await client.GetBlogPostCollection({
      limit: 100,
      preview,
      locale,
    });

    // Filter out null/undefined items
    return result.blogCollection?.items?.filter((item) => !!item) || [];
  } catch (error) {
    console.error(`Error fetching blog posts (locale: ${locale}, preview: ${preview}):`, error);
    return []; // Return empty array on error
  }
});

const getBlogPost = cache(
  async (slug: string, locale: string, preview = false): Promise<BlogPageItem | null> => {
    const client = getContentfulClient({ preview });
    const result = await client.GetBlogPostBySlug({ slug, preview, locale });
    const post = result.blogCollection?.items?.[0];
    return (post as BlogPageItem | null) ?? null;
  },
);

const getLatestPosts = cache(
  async (locale: string, currentPostSlug: string, preview = false): Promise<BlogPageItem[]> => {
    const client = getContentfulClient({ preview });

    try {
      const result = await client.GetBlogPostCollection({
        limit: 4,
        preview,
        locale,
      });

      const filteredPosts =
        result.blogCollection?.items
          ?.filter((item) => item?.slug !== currentPostSlug && !!item)
          .slice(0, 3) || [];

      return filteredPosts as BlogPageItem[];
    } catch (error) {
      console.error(
        `Error fetching latest blog posts (locale: ${locale}, preview: ${preview}):`,
        error,
      );
      return [];
    }
  },
);

const getCategory = cache(async (categorySlug: string, locale: string, preview = false) => {
  const client = getContentfulClient({ preview });
  try {
    const result = await client.GetCategoryBySlug({
      slug: categorySlug,
      preview,
      locale,
    });
    const category = result.categoryCollection?.items?.[0];
    return category;
  } catch (error) {
    console.error(`Error fetching category:`, error);
    return null;
  }
});

const getCategoryPosts = cache(async (categorySlug: string, locale: string, preview = false) => {
  const client = getContentfulClient({ preview });
  try {
    const result = await client.GetBlogPostsByCategory({
      categorySlug,
      preview,
      locale,
      limit: 12,
    });

    return result.categoryCollection?.items?.[0]?.linkedFrom?.entryCollection?.items || [];
  } catch (error) {
    console.error(`Error fetching category posts:`, error);
    return [];
  }
});

export { getAllBlogPosts, getBlogPost, getCategory, getCategoryPosts, getLatestPosts };
