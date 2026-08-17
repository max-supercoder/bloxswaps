import { env } from "@web/env.mts";
import type { MetadataRoute } from "next";
import EnglishOnlyRoutes from "../../data/englishOnlyRoutes.js";
import { itemHrefSlug } from "../components/value-sheet/utils";
import { routing } from "../i18n/routing";
import { getSiteItemsCached } from "../lib/api/inventory";
import { ItemRarity } from "../utils/constants";
import {
  getAllBlogPosts,
  getAllCategories,
  getAllTags,
} from "./[locale]/(static)/blog/_utils";

export const revalidate = 86400;

export async function generateSitemaps() {
  return routing.locales.map((locale) => ({ id: locale }));
}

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

  const isRouteEnglishOnly = (route: string) => {
    return EnglishOnlyRoutes.includes(route);
  };

  const sitemapEntries: MetadataRoute.Sitemap = [];

  const excludedRoutePrefixes = ["/admin", "/affiliate", "/profile", "/profit"];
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
      });
    }
  }

  // The static routes above are the sitemap's real job; blog entries are an addition. A content
  // API that is down must not fail the build and take the whole sitemap with it.
  const blogs = await getAllBlogPosts(locale).catch((error) => {
    console.error(`Sitemap: blog posts unavailable for ${locale}`, error);
    return [];
  });
  for (const blog of blogs) {
    sitemapEntries.push({
      url: `${baseUrl}${locale === routing.defaultLocale ? "" : `/${locale}`}/blog/${encodeURIComponent(blog.slug)}`,
      lastModified: blog.publishedAt ? new Date(blog.publishedAt) : new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }

  // A category's slug is locale-independent, so one fetch covers every locale's sitemap.
  const categories = await getAllCategories(locale).catch((error) => {
    console.error(`Sitemap: categories unavailable for ${locale}`, error);
    return [];
  });
  for (const category of categories) {
    sitemapEntries.push({
      url: buildUrl(locale, `/blog/category/${category.slug}`),
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.1,
    });
  }

  // Tags are created in the CMS, so the sitemap reads them rather than listing them in code — a
  // new tag appears here as soon as the sitemap's cache is busted, with no deploy. Like a
  // category, a tag's slug is locale-independent, so one fetch covers every locale's sitemap.
  const tags = await getAllTags().catch((error) => {
    console.error(`Sitemap: tags unavailable for ${locale}`, error);
    return [];
  });
  for (const tag of tags) {
    sitemapEntries.push({
      url: buildUrl(locale, `/blog/tag/${tag.slug}`),
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.5,
    });
  }

  const allAuthorSlugs = new Set<string>();
  for (const blog of blogs) {
    for (const author of blog.authors) allAuthorSlugs.add(author.slug);
  }

  for (const authorSlug of allAuthorSlugs) {
    const authorRoutePath = `/author/${authorSlug}`;
    sitemapEntries.push({
      url: buildUrl(locale, authorRoutePath),
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.6,
    });
  }

  const mm2ValueSlugs = new Set<string>();
  for (const rarity of Object.values(ItemRarity)) {
    mm2ValueSlugs.add(rarity.toLowerCase());
  }
  for (const typeSlug of ["gun", "knife", "pet"]) {
    mm2ValueSlugs.add(typeSlug);
  }
  try {
    const items = await getSiteItemsCached(3600);
    for (const item of items) {
      mm2ValueSlugs.add(itemHrefSlug(item));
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
    });
  }

  return sitemapEntries;
}
