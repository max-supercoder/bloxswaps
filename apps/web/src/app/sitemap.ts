import { env } from "@web/env.mjs";
import type { MetadataRoute } from "next";
import EnglishOnlyRoutes from "../../data/englishOnlyRoutes.js";
import { routing } from "../i18n/routing"; // Adjusted path
import type { Blog, Category, Sdk } from "../lib/contentful/__generated/sdk";
import { getContentfulClient } from "../lib/contentful/contentfulClient";

export const revalidate = 3600;

// This function generates the index sitemap
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let baseUrl = env.NEXT_PUBLIC_SITE_DOMAIN?.startsWith("http")
    ? env.NEXT_PUBLIC_SITE_DOMAIN
    : `https://${env.NEXT_PUBLIC_SITE_DOMAIN || "localhost:3000"}`;
  baseUrl = baseUrl.replace(/\/$/, ""); // Remove trailing slash

  const isRouteEnglishOnly = (route: string) => {
    return EnglishOnlyRoutes.includes(route);
  };

  const getCategories = async (client: Sdk, locale: string) => {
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
        ...(result.categoryCollection?.items?.filter((item) => !!item) as unknown as Category[]),
      );
      const fetchedItems = result.categoryCollection?.items;
      if (!fetchedItems || fetchedItems.length < limit) {
        hasMore = false;
      }
      skip += limit;
    }
    return categories;
  };

  const getBlogs = async (client: Sdk, locale: string) => {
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
      blogs.push(...(result.blogCollection?.items?.filter((item) => !!item) as unknown as Blog[]));
      const fetchedBlogItems = result.blogCollection?.items;
      if (!fetchedBlogItems || fetchedBlogItems.length < limit) {
        hasMore = false;
      }
      skip += limit;
    }
    return blogs;
  };

  const sitemapEntries: MetadataRoute.Sitemap = [];
  const client = getContentfulClient({ preview: false });

  const pathsToProcessWithAlternates = [
    ...new Set(Object.values(routing.pathnames).filter((p) => p !== "/admin")),
  ];

  for (const routePath of pathsToProcessWithAlternates) {
    if (isRouteEnglishOnly(routePath)) {
      if (routing.locales.includes("en")) {
        const englishUrl = `${baseUrl}${routing.defaultLocale === "en" ? "" : "/en"}${routePath}`;
        sitemapEntries.push({
          url: englishUrl,
          lastModified: new Date(),
          changeFrequency: "weekly",
          priority: 0.1,
        });
      }
    } else {
      const alternatesLanguages: Record<string, string> = {};
      let primaryUrl = "";

      for (const locale of routing.locales) {
        const localizedUrl = `${baseUrl}${locale === routing.defaultLocale ? "" : `/${locale}`}${
          routePath === "/" ? "" : routePath
        }`;
        alternatesLanguages[locale] = localizedUrl;
        if (locale === routing.defaultLocale) {
          primaryUrl = localizedUrl;
        }
      }

      if (!primaryUrl && Object.keys(alternatesLanguages).length > 0) {
        const firstAvailableLocaleKey = routing.locales.find((loc) => alternatesLanguages[loc]);
        if (firstAvailableLocaleKey) {
          const fallbackUrl = alternatesLanguages[firstAvailableLocaleKey];
          if (fallbackUrl) {
            primaryUrl = fallbackUrl;
          }
        }
        if (!primaryUrl) {
          const firstUrlInAlternates = Object.values(alternatesLanguages)[0];
          if (firstUrlInAlternates) {
            primaryUrl = firstUrlInAlternates;
          }
        }
      }

      if (primaryUrl) {
        let changeFrequency: MetadataRoute.Sitemap[0]["changeFrequency"] = "weekly";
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
          case "/terms-of-service":
            changeFrequency = "yearly";
            priority = 0.3;
            lastModified = new Date("2025-05-29");
            break;
          case "/privacy-policy":
            changeFrequency = "yearly";
            priority = 0.3;
            lastModified = new Date("2025-05-29");
            break;
          case "/refund-policy":
            changeFrequency = "yearly";
            priority = 0.3;
            lastModified = new Date("2025-05-29");
            break;
          default:
            break;
        }

        sitemapEntries.push({
          url: primaryUrl,
          lastModified,
          changeFrequency,
          priority,
          alternates: {
            languages: alternatesLanguages,
          },
        });
      }
    }
  }

  for (const locale of routing.locales) {
    const blogs = await getBlogs(client, locale);
    for (const blog of blogs) {
      sitemapEntries.push({
        url: `${baseUrl}${locale === routing.defaultLocale ? "" : `/${locale}`}/blog/${blog.slug}`,
        lastModified: new Date(blog.sys.firstPublishedAt),
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
  }

  const allCategorySlugs = new Set<string>();
  for (const locale of routing.locales) {
    const categoriesInLocale = await getCategories(client, locale);
    for (const category of categoriesInLocale) {
      if (category.slug) {
        allCategorySlugs.add(category.slug);
      }
    }
  }

  for (const categorySlug of allCategorySlugs) {
    const alternatesLanguages: Record<string, string> = {};
    let primaryUrl = "";
    const categoryBasePath = "/blog/category";

    for (const locale of routing.locales) {
      const localizedUrl = `${baseUrl}${
        locale === routing.defaultLocale ? "" : `/${locale}`
      }${categoryBasePath}/${categorySlug}`;
      alternatesLanguages[locale] = localizedUrl;
      if (locale === routing.defaultLocale) {
        primaryUrl = localizedUrl;
      }
    }

    if (!primaryUrl && Object.keys(alternatesLanguages).length > 0) {
      const firstAvailableLocaleKey = routing.locales.find((loc) => alternatesLanguages[loc]);
      if (firstAvailableLocaleKey) {
        const fallbackUrl = alternatesLanguages[firstAvailableLocaleKey];
        if (fallbackUrl) {
          primaryUrl = fallbackUrl;
        }
      }
      if (!primaryUrl) {
        const firstUrlInAlternates = Object.values(alternatesLanguages)[0];
        if (firstUrlInAlternates) {
          primaryUrl = firstUrlInAlternates;
        }
      }
    }

    if (primaryUrl) {
      sitemapEntries.push({
        url: primaryUrl,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 0.1,
        alternates: {
          languages: alternatesLanguages,
        },
      });
    }
  }

  return sitemapEntries;
}
