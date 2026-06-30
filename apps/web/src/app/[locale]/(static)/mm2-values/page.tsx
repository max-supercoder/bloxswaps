import type { ValueSheetItemResponseDto } from "@bloxswaps/dto";
import { env } from "@web/env.mts";
import ValueSheetSEOContent from "@web/src/app/[locale]/(static)/mm2-values/_components/ValueSheetSEOContent";
import Client from "@web/src/app/[locale]/(static)/mm2-values/client";
import JsonLd from "@web/src/components/JsonLd";
import { routing } from "@web/src/i18n/routing";
import { getValueSheetItemsCached } from "@web/src/lib/api/itemDatabase";
import { getTrendingItemsCached } from "@web/src/lib/api/stats";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import { getTranslations } from "next-intl/server";

export const revalidate = 3600;

export const generateMetadata = async ({
  params,
  searchParams,
}: PageProps<"/[locale]/mm2-values">) => {
  const { locale } = await params;
  const { page } = await searchParams;
  const currentPage = parseInitialPage(page);
  const tValueSheet = await getTranslations({
    locale,
    namespace: "PAGES.VALUE_SHEET",
  });
  const title = tValueSheet.has("SEO.TITLE")
    ? tValueSheet("SEO.TITLE")
    : tValueSheet("TITLE");
  const description = tValueSheet.has("SEO.DESC")
    ? tValueSheet("SEO.DESC")
    : tValueSheet("SUBTITLE");

  // Self-referencing canonical per locale + hreflang for every locale with an
  // x-default pointing at the English URL.
  const canonical = generateCanonicalUrl(
    "/mm2-values",
    locale,
    routing.defaultLocale,
  );
  const languages = generateHreflangAlternates(
    "/mm2-values",
    routing.locales,
    routing.defaultLocale,
  );

  return generateSEO({
    title,
    description,
    alternates: {
      canonical,
      languages,
    },
    robots:
      currentPage > 1
        ? { index: false, follow: true }
        : { index: true, follow: true },
    openGraph: {
      title,
      description,
    },
    twitter: {
      title,
      description,
    },
  });
};

function parseInitialPage(raw: string | string[] | undefined) {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const n = parseInt(value ?? "1", 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

export default async function ValueSheetPage({
  searchParams,
}: PageProps<"/[locale]/mm2-values">) {
  const { page } = await searchParams;
  const initialPage = parseInitialPage(page);

  let items: ValueSheetItemResponseDto[] = [];
  let trendingIds: string[] = [];
  try {
    const [supplyItems, trending] = await Promise.all([
      getValueSheetItemsCached(3600),
      getTrendingItemsCached(),
    ]);
    items = supplyItems;
    trendingIds = Array.isArray(trending) ? trending.map((i) => i.id) : [];
  } catch (e) {
    console.error(e);
    // If the API fails, render an empty table; the layout already handles errors globally
    items = [];
  }

  // Add compact ItemList structured data for SEO (limit to reduce HTML size)
  const list = items.slice(0, 25).map((i, idx) => ({
    "@type": "ListItem",
    position: idx + 1,
    name: i.displayName,
    offers: {
      "@type": "Offer",
      price: `${i.currentPrices?.marketPrice ?? ""}`,
      url: `${env.NEXT_PUBLIC_SITE_DOMAIN}/mm2-values`,
    },
  }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: list,
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <Client
        items={items}
        initialPage={initialPage}
        trendingIds={trendingIds}
      />
      <ValueSheetSEOContent />
    </>
  );
}
