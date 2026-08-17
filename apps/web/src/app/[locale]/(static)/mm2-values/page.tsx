import type { ValueSheetItemResponseDto } from "@bloxswaps/dto";
import { env } from "@web/env.mts";
import ValueSheetSEOContent from "@web/src/app/[locale]/(static)/mm2-values/_components/ValueSheetSEOContent";
import Client from "@web/src/app/[locale]/(static)/mm2-values/client";
import CmsPageContent from "@web/src/components/cms/CmsPageContent";
import JsonLd from "@web/src/components/JsonLd";
import { itemSeoName } from "@web/src/components/value-sheet/utils";
import { routing } from "@web/src/i18n/routing";
import { getValueSheetItemsCached } from "@web/src/lib/api/itemDatabase";
import { getPageContent } from "@web/src/lib/api/public-content";
import { getTrendingItemsCached } from "@web/src/lib/api/stats";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import Decimal from "decimal.js";
import { getTranslations } from "next-intl/server";

export const revalidate = 3600;

// The CMS page whose copy, meta and FAQs override what this route ships with.
const VALUE_SHEET_PAGE_PATH = "/mm2-values";

export const generateMetadata = async ({
  params,
  searchParams,
}: PageProps<"/[locale]/mm2-values">) => {
  const { locale } = await params;
  const { page } = await searchParams;
  const currentPage = parseInitialPage(page);
  const [tValueSheet, tPagination] = await Promise.all([
    getTranslations({ locale, namespace: "PAGES.VALUE_SHEET" }),
    getTranslations({ locale, namespace: "COMMON.PAGINATION" }),
  ]);
  // A page registered in the CMS owns its search snippet; the shipped i18n copy is the fallback.
  const cmsPage = await getPageContent(VALUE_SHEET_PAGE_PATH, locale);

  const baseTitle =
    cmsPage?.metaTitle ||
    (tValueSheet.has("SEO.TITLE")
      ? tValueSheet("SEO.TITLE")
      : tValueSheet("TITLE"));
  const title =
    currentPage > 1
      ? tPagination("PAGED_TITLE", { title: baseTitle, page: currentPage })
      : baseTitle;
  const description =
    cmsPage?.metaDescription ||
    (tValueSheet.has("SEO.DESC")
      ? tValueSheet("SEO.DESC")
      : tValueSheet("SUBTITLE"));

  const canonical = generateCanonicalUrl(
    "/mm2-values",
    locale,
    routing.defaultLocale,
    currentPage,
  );
  const languages = generateHreflangAlternates(
    "/mm2-values",
    routing.locales,
    routing.defaultLocale,
    currentPage,
  );

  return generateSEO({
    title,
    description,
    alternates: {
      canonical,
      languages,
    },
    robots: { index: true, follow: true },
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

// Mirrors the client's default page size so the schema lists exactly the rows rendered
const PAGE_SIZE = 10;

export default async function ValueSheetPage({
  params,
  searchParams,
}: PageProps<"/[locale]/mm2-values">) {
  const { locale } = await params;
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

  const tValueSheet = await getTranslations({
    locale,
    namespace: "PAGES.VALUE_SHEET",
  });

  const marketValue = (i: ValueSheetItemResponseDto) =>
    new Decimal(i.currentPrices?.marketPrice ?? 0);
  const start = (initialPage - 1) * PAGE_SIZE;
  const pagedItems = [...items]
    .sort((a, b) => marketValue(b).comparedTo(marketValue(a)))
    .slice(start, start + PAGE_SIZE);

  const basePath = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${
    locale === routing.defaultLocale ? "" : `${locale}/`
  }mm2-values`;
  const pageUrl =
    initialPage > 1 ? `${basePath}?page=${initialPage}` : basePath;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: tValueSheet.has("SEO.TITLE")
      ? tValueSheet("SEO.TITLE")
      : tValueSheet("TITLE"),
    url: pageUrl,
    description: tValueSheet.has("SEO.DESC")
      ? tValueSheet("SEO.DESC")
      : tValueSheet("SUBTITLE"),
    inLanguage: locale,
    mainEntity: {
      "@type": "ItemList",
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      numberOfItems: pagedItems.length,
      itemListElement: pagedItems.map((item, idx) => ({
        "@type": "ListItem",
        position: start + idx + 1,
        name: itemSeoName(item),
        url: `${basePath}/${item.slug}`,
      })),
    },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <Client
        items={items}
        initialPage={initialPage}
        trendingIds={trendingIds}
      />
      {/* Page copy + FAQ (and its FAQPage schema) belong to page 1 only —
          paginated variants are just the item list and its pagination. */}
      {initialPage === 1 && (
        <CmsPageContent
          faqHeading={tValueSheet("SEO_CONTENT.FAQ_TITLE")}
          locale={locale}
          path={VALUE_SHEET_PAGE_PATH}
        >
          <ValueSheetSEOContent />
        </CmsPageContent>
      )}
    </>
  );
}
