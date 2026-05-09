import { env } from "@web/env.mts";
import { routing } from "@web/src/i18n/routing";
import { NextResponse } from "next/server";

export const revalidate = 86400;

export async function GET() {
  let baseUrl = env.NEXT_PUBLIC_SITE_DOMAIN?.startsWith("http")
    ? env.NEXT_PUBLIC_SITE_DOMAIN
    : `https://${env.NEXT_PUBLIC_SITE_DOMAIN || "localhost:3000"}`;
  baseUrl = baseUrl.replace(/\/$/, "");

  const sitemapEntries = routing.locales
    .map(
      (locale) =>
        `  <sitemap>\n    <loc>${baseUrl}/sitemap/${locale}.xml</loc>\n  </sitemap>`,
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries}
</sitemapindex>`;

  return new NextResponse(xml, {
    headers: {
      "Content-Type": "application/xml",
    },
  });
}
