import { env } from "@web/env.mts";
import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";
import EnglishOnlyRoutes from "../../data/englishOnlyRoutes.js";
import { itemHrefSlug } from "../components/value-sheet/utils";
import { routing } from "../i18n/routing";
import { getSiteItemsCached } from "../lib/api/inventory";
import type { Blog, Category } from "../lib/contentful/__generated/sdk";
import { getContentfulClient } from "../lib/contentful/contentfulClient";
import { ItemRarity } from "../utils/constants";
import { authorNameToSlug } from "./[locale]/(static)/blog/_utils";

export const revalidate = 86400;

export async function generateSitemaps() {
  return routing.locales.map((locale) => ({ id: locale }));
}

async function fetchCategories(locale: string) {
  try {
    const client = getContentfulClient({ preview: false });
    let skip = 0;
    const categories: Category[] = [];
    const limit = 1000;
    let hasMore = true;
    while (hasMore) {
      const result = await client.GetCategoryCollection({
        limit,
        preview: false,
        locale,
        skip,
      });
      categories.push(
        ...(result.categoryCollection?.items?.filter(
          (item) => !!item,
        ) as unknown as Category[]),
      );
      const fetchedItems = result.categoryCollection?.items;
      if (!fetchedItems || fetchedItems.length < limit) {
        hasMore = false;
      }
      skip += limit;
    }
    return categories;
  } catch (error) {
    console.error(
      `Error fetching categories for sitemap (locale: ${locale}):`,
      error,
    );
    return [];
  }
}

async function fetchBlogs(locale: string) {
  try {
    const client = getContentfulClient({ preview: false });
    let skip = 0;
    const blogs: Blog[] = [];
    const limit = 1000;
    let hasMore = true;
    while (hasMore) {
      const result = await client.GetBlogPostCollection({
        limit,
        preview: false,
        locale,
        skip,
      });
      blogs.push(
        ...(result.blogCollection?.items?.filter(
          (item) => !!item,
        ) as unknown as Blog[]),
      );
      const fetchedBlogItems = result.blogCollection?.items;
      if (!fetchedBlogItems || fetchedBlogItems.length < limit) {
        hasMore = false;
      }
      skip += limit;
    }
    return blogs;
  } catch (error) {
    console.error(
      `Error fetching blogs for sitemap (locale: ${locale}):`,
      error,
    );
    return [];
  }
}

const cachedGetCategories = unstable_cache(
  fetchCategories,
  ["sitemap-categories"],
  { tags: ["contentful-categories"], revalidate: 86400 },
);

const cachedGetBlogs = unstable_cache(fetchBlogs, ["sitemap-blogs"], {
  tags: ["contentful-blog-list"],
  revalidate: 86400,
});

export default async function sitemap(props: {
  id: Promise<string>;
}): Promise<MetadataRoute.Sitemap> {
  const locale = await props.id;
  if (!routing.locales.includes(locale as (typeof routing.locales)[number])) {
    return [];
  }

  let baseUrl = env.NEXT_PUBLIC_SITE_DOMAIN?.startsWith("http")
    ? env.NEXT_PUBLIC_SITE_DOMAIN
    : `https://${env.NEXT_PUBLIC_SITE_DOMAIN || "localhost:3000"}`;
  baseUrl = baseUrl.replace(/\/$/, "");

  const buildUrl = (loc: string, routePath: string) =>
    `${baseUrl}${loc === routing.defaultLocale ? "" : `/${loc}`}${routePath === "/" ? "" : routePath}`;

  const buildAlternates = (routePath: string): Record<string, string> => {
    const languages: Record<string, string> = {};
    for (const loc of routing.locales) {
      languages[loc] = buildUrl(loc, routePath);
    }
    return languages;
  };

  const isRouteEnglishOnly = (route: string) => {
    return EnglishOnlyRoutes.includes(route);
  };

  const sitemapEntries: MetadataRoute.Sitemap = [];

  const excludedRoutePrefixes = [
    "/admin",
    "/affiliate",
    "/profile",
    "/profit",
    "/translate-blog",
  ];
  const isExcludedFromSitemap = (routePath: string) =>
    excludedRoutePrefixes.some(
      (prefix) => routePath === prefix || routePath.startsWith(`${prefix}/`),
    );

  const pathsToProcess = [
    ...new Set(
      Object.values(routing.pathnames).filter(
        (routePath) =>
          !routePath.includes("[") && !isExcludedFromSitemap(routePath),
      ),
    ),
  ];

  for (const routePath of pathsToProcess) {
    if (isRouteEnglishOnly(routePath)) {
      if (locale !== "en") continue;

      let changeFrequency: MetadataRoute.Sitemap[0]["changeFrequency"] =
        "yearly";
      let priority = 0.3;
      let lastModified = new Date("2025-05-29");

      switch (routePath) {
        case "/terms-of-service":
        case "/privacy-policy":
        case "/refund-policy":
          changeFrequency = "yearly";
          priority = 0.3;
          lastModified = new Date("2025-05-29");
          break;
        default:
          changeFrequency = "weekly";
          priority = 0.1;
          lastModified = new Date();
          break;
      }

      sitemapEntries.push({
        url: buildUrl("en", routePath),
        lastModified,
        changeFrequency,
        priority,
      });
    } else {
      let changeFrequency: MetadataRoute.Sitemap[0]["changeFrequency"] =
        "weekly";
      let priority = 0.8;
      let lastModified = new Date();

      switch (routePath) {
        case "/":
          changeFrequency = "daily";
          priority = 1;
          break;
        case "/faq":
          changeFrequency = "monthly";
          priority = 0.5;
          lastModified = new Date("2025-05-29");
          break;
        case "/blog":
          changeFrequency = "daily";
          priority = 0.9;
          break;
        case "/trade-mm2":
          changeFrequency = "weekly";
          priority = 0.8;
          break;
        case "/mm2-trade-checker":
          changeFrequency = "weekly";
          priority = 0.7;
          break;
        default:
          break;
      }

      sitemapEntries.push({
        url: buildUrl(locale, routePath),
        lastModified,
        changeFrequency,
        priority,
        alternates: {
          languages: buildAlternates(routePath),
        },
      });
    }
  }

  const blogs = await cachedGetBlogs(locale);
  for (const blog of blogs) {
    if (!blog.slug) continue;
    sitemapEntries.push({
      url: `${baseUrl}${locale === routing.defaultLocale ? "" : `/${locale}`}/blog/${encodeURIComponent(blog.slug)}`,
      lastModified: new Date(blog.sys.firstPublishedAt),
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }

  const allCategorySlugs = new Set<string>();
  for (const loc of routing.locales) {
    const categoriesInLocale = await cachedGetCategories(loc);
    for (const category of categoriesInLocale) {
      if (category.slug) {
        allCategorySlugs.add(category.slug);
      }
    }
  }

  for (const categorySlug of allCategorySlugs) {
    const categoryBasePath = "/blog/category";
    const categoryRoutePath = `${categoryBasePath}/${categorySlug}`;

    sitemapEntries.push({
      url: buildUrl(locale, categoryRoutePath),
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.1,
      alternates: {
        languages: buildAlternates(categoryRoutePath),
      },
    });
  }

  const allAuthorSlugs = new Set<string>();
  for (const blog of blogs) {
    if (blog.author?.name)
      allAuthorSlugs.add(authorNameToSlug(blog.author.name));
  }

  for (const authorSlug of allAuthorSlugs) {
    const authorRoutePath = `/author/${authorSlug}`;
    sitemapEntries.push({
      url: buildUrl(locale, authorRoutePath),
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.6,
      alternates: {
        languages: buildAlternates(authorRoutePath),
      },
    });
  }

  const mm2ValueSlugs = new Set<string>();
  for (const rarity of Object.values(ItemRarity)) {
    mm2ValueSlugs.add(rarity.toLowerCase());
  }
  for (const typeSlug of ["gun", "knife", "pet"]) {
    mm2ValueSlugs.add(typeSlug);
  }
  const itemSlugs = new Set<string>();
  try {
    const items = await getSiteItemsCached(3600);
    for (const item of items) {
      const slug = itemHrefSlug(item);
      mm2ValueSlugs.add(slug);
      itemSlugs.add(slug);
    }
  } catch (error) {
    console.error("Error fetching items for sitemap:", error);
  }

  for (const valueSlug of mm2ValueSlugs) {
    const valueRoutePath = `/mm2-values/${valueSlug}`;
    sitemapEntries.push({
      url: buildUrl(locale, valueRoutePath),
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.6,
      alternates: {
        languages: buildAlternates(valueRoutePath),
      },
    });
  }

  for (const itemSlug of itemSlugs) {
    const itemRoutePath = `/item-database/${itemSlug}`;
    sitemapEntries.push({
      url: buildUrl(locale, itemRoutePath),
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.6,
      alternates: {
        languages: buildAlternates(itemRoutePath),
      },
    });
  }

  return sitemapEntries;
}
