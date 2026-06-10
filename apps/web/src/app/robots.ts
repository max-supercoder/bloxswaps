// app/robots.ts
import { env } from "@web/env.mts";
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const site = env.NEXT_PUBLIC_SITE_DOMAIN || "localhost:3000";
  const baseUrl = site.startsWith("http")
    ? site.replace(/\/$/, "")
    : `https://${site}`;

  const isProd =
    (process.env.VERCEL_ENV
      ? process.env.VERCEL_ENV === "production"
      : process.env.NODE_ENV === "production") &&
    process.env.NEXT_PUBLIC_DISABLE_INDEXING !== "1";

  // Block non-prod deployments from indexing
  if (!isProd) return { rules: [{ userAgent: "*", disallow: "/" }] };

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/admin/*",
          "/*/admin",
          "/*/admin/*",
          "/api",
          "/api/*",
          "/affiliate",
          "/affiliate/*",
          "/*/affiliate",
          "/*/affiliate/*",
          "/profit",
          "/profit/*",
          "/*/profit",
          "/*/profit/*",
          // Block querystring variants of trade-mm2 to avoid crawl duplicates
          "/trade-mm2?*",
          "/*/trade-mm2?*",
          // Block paginated/querystring variants of mm2-values (e.g. ?page=2)
          // which duplicate the main list page's content and FAQs
          "/mm2-values?*",
          "/*/mm2-values?*",
          // add any private routes here
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap-index.xml`,
    host: new URL(baseUrl).host,
  };
}
