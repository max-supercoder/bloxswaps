import type {
  ItemDetailsQuantityResponseDto,
  ValueSheetItemResponseDto,
} from "@bloxswaps/dto";
import type { Href } from "@web/data/Navigation";
import { env } from "@web/env.mts";
import ValueSheetClient from "@web/src/app/[locale]/(static)/mm2-values/client";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import CmsPageContent from "@web/src/components/cms/CmsPageContent";
import JsonLd from "@web/src/components/JsonLd";
import {
  itemHrefSlug,
  itemSeoName,
} from "@web/src/components/value-sheet/utils";
import { routing } from "@web/src/i18n/routing";
import {
  getRelatedItemsCached,
  getSiteItemsCached,
} from "@web/src/lib/api/inventory";
import {
  // getItemHoldersCached,
  getValueSheetItemsCached,
} from "@web/src/lib/api/itemDatabase";
import { getPageContent } from "@web/src/lib/api/public-content";

import {
  getPriceHistoryCached,
  getPricePredictionCached,
  getTradeVolumeCached,
} from "@web/src/lib/api/stats";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import { ItemRarity } from "@web/src/utils/constants";
import generateSEO, {
  generateBreadcrumbListSchema,
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import Decimal from "decimal.js";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import CategorySEOContent from "./_components/CategorySEOContent";
import ItemFaqSection from "./_components/ItemFaqSection";
import Client from "./client";

export const revalidate = 3600;
export const dynamicParams = true;

const SIMILAR_LIMIT = 6;

// Cap how many item pages are pre-rendered at build time to keep Vercel builds fast.
// The rest render on-demand on first request and are cached via ISR (dynamicParams = true).
const STATIC_ITEM_LIMIT = 100;

// Rarity slugs that should render the category list view instead of an item.
// Stored lowercase so detection works regardless of URL casing.
const RARITY_SLUGS = new Set<string>(
  Object.values(ItemRarity).map((r) => r.toLowerCase()),
);

// Type slugs map lowercase URL → canonical type name used in item.type and filter state.
// `Misc` is intentionally excluded — it's too broad to be useful as a landing page.
const TYPE_SLUGS = new Map<string, string>([
  ["gun", "Gun"],
  ["knife", "Knife"],
  ["pet", "Pet"],
]);

function matchRaritySlug(slug: string) {
  const decoded = decodeURIComponent(slug).toLowerCase();
  return RARITY_SLUGS.has(decoded) ? decoded : null;
}

function matchTypeSlug(slug: string) {
  const decoded = decodeURIComponent(slug).toLowerCase();
  return TYPE_SLUGS.get(decoded) ?? null;
}

function parseInitialPage(raw: string | string[] | undefined) {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const n = parseInt(value ?? "1", 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

async function findBySlug(slug: string) {
  const items = await getSiteItemsCached(3600);
  const decoded = decodeURIComponent(slug).toLowerCase();
  const item = items.find((i) => itemHrefSlug(i) === decoded);
  return { items, item };
}

function similarItems(
  all: ItemDetailsQuantityResponseDto[],
  current: ItemDetailsQuantityResponseDto,
) {
  const typeKey = (current.type || "").toLowerCase();
  return all
    .filter(
      (i) => i.id !== current.id && (i.type || "").toLowerCase() === typeKey,
    )
    .sort((a, b) => {
      const av = new Decimal(a.currentPrices?.marketPrice ?? 0);
      const bv = new Decimal(b.currentPrices?.marketPrice ?? 0);
      return bv.comparedTo(av);
    })
    .slice(0, SIMILAR_LIMIT);
}

// Resolve admin-curated related items (which carry no prices) back to the full
// priced item objects, preserving the backend's shared-group ranking order.
async function getSimilar(
  all: ItemDetailsQuantityResponseDto[],
  current: ItemDetailsQuantityResponseDto,
) {
  const related = await getRelatedItemsCached(current.id);
  if (!related || related.items.length === 0) return similarItems(all, current);

  const byId = new Map<
    ItemDetailsQuantityResponseDto["id"],
    ItemDetailsQuantityResponseDto
  >(all.map((i) => [i.id, i]));
  return related.items
    .flatMap((r) => byId.get(r.id) ?? [])
    .slice(0, SIMILAR_LIMIT);
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/[locale]/mm2-values/[slug]">) {
  const { slug, locale } = await params;
  const { page } = await searchParams;
  const currentPage = parseInitialPage(page);
  const [t, tPagination] = await Promise.all([
    getTranslations({ locale, namespace: "PAGES.VALUE_SHEET.DETAIL_PAGE" }),
    getTranslations({ locale, namespace: "COMMON.PAGINATION" }),
  ]);

  const messages = await getMessages({ locale });

  // One lookup for all three branches below — rarity, type and item pages are the same route, so
  // they share a CMS entry keyed on the slug. A page registered there owns its search snippet.
  const cmsPage = await getPageContent(`/mm2-values/${slug}`, locale);

  // hreflang alternates for every locale + an x-default pointing at the English URL
  const buildLanguages = (pageSlug: string, page?: number) =>
    generateHreflangAlternates(
      `/mm2-values/${pageSlug}`,
      routing.locales,
      routing.defaultLocale,
      page,
    );

  const buildCategorySEO = (
    category: "RARITY_PAGE" | "TYPE_PAGE",
    pageSlug: string,
  ) => {
    const data: { SEO_TITLE: string; SEO_DESC: string } | undefined =
      messages?.PAGES?.VALUE_SHEET?.[category]?.BY_SLUG?.[pageSlug];
    if (!data) return null;
    const baseTitle = cmsPage?.metaTitle || data.SEO_TITLE;
    const title =
      currentPage > 1
        ? tPagination("PAGED_TITLE", { title: baseTitle, page: currentPage })
        : baseTitle;
    const description = cmsPage?.metaDescription || data.SEO_DESC;
    const canonical = generateCanonicalUrl(
      `/mm2-values/${pageSlug}`,
      locale,
      routing.defaultLocale,
      currentPage,
    );
    return generateSEO({
      title,
      description,
      alternates: {
        canonical,
        languages: buildLanguages(pageSlug, currentPage),
      },
      robots: { index: true, follow: true },
      openGraph: { title, description },
      twitter: { title, description },
    });
  };

  const rarity = matchRaritySlug(slug);
  if (rarity) {
    const seo = buildCategorySEO("RARITY_PAGE", rarity);
    if (seo) return seo;
  }

  const type = matchTypeSlug(slug);
  if (type) {
    const seo = buildCategorySEO("TYPE_PAGE", type.toLowerCase());
    if (seo) return seo;
  }

  const { item } = await findBySlug(slug);
  if (!item) {
    return {
      title: t("NOT_FOUND_TITLE"),
      robots: { index: false, follow: false },
    };
  }

  const name = itemSeoName(item);
  const title = cmsPage?.metaTitle || t("SEO_TITLE", { name });
  const description = cmsPage?.metaDescription || t("SEO_DESC", { name });
  const canonical = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${
    locale === "en" ? "" : `${locale}/`
  }mm2-values/${slug}`;

  return generateSEO({
    title,
    description,
    alternates: { canonical, languages: buildLanguages(slug) },
    robots:
      currentPage > 1
        ? { index: false, follow: true }
        : { index: true, follow: true },
    openGraph: {
      title,
      description,
      images: item.image ? [{ url: item.image, alt: name }] : undefined,
    },
    twitter: { title, description },
  });
}

export async function generateStaticParams() {
  const rarityParams = Array.from(RARITY_SLUGS).map((slug) => ({ slug }));
  const typeParams = Array.from(TYPE_SLUGS.keys()).map((slug) => ({ slug }));
  try {
    const items = await getSiteItemsCached(3600);
    const topItems = [...items]
      .sort(
        (a, b) =>
          (b.currentPrices?.demand ?? 0) - (a.currentPrices?.demand ?? 0),
      )
      .slice(0, STATIC_ITEM_LIMIT);
    return [
      ...rarityParams,
      ...typeParams,
      ...topItems.map((i) => ({ slug: itemHrefSlug(i) })),
    ];
  } catch {
    return [...rarityParams, ...typeParams];
  }
}

export default async function ItemDetailPage({
  params,
  searchParams,
}: PageProps<"/[locale]/mm2-values/[slug]">) {
  const { slug, locale } = await params;
  if (!hasLocale(routing.locales, locale)) return notFound();

  // Rarity, type and item pages are one route, so they share one CMS entry keyed on the slug.
  const cmsPath = `/mm2-values/${slug}`;
  const tCms = await getTranslations({
    locale,
    namespace: "PAGES.VALUE_SHEET.SEO_CONTENT",
  });

  const rarity = matchRaritySlug(slug);
  if (rarity) {
    const { page } = await searchParams;
    const initialPage = parseInitialPage(page);
    let items: ValueSheetItemResponseDto[] = [];
    try {
      items = await getValueSheetItemsCached(3600);
    } catch (e) {
      console.error(e);
      items = [];
    }
    return (
      <>
        <ValueSheetClient
          items={items}
          initialRarity={rarity}
          initialPage={initialPage}
        />
        {initialPage === 1 && (
          <CmsPageContent
            faqHeading={tCms("FAQ_TITLE")}
            locale={locale}
            path={cmsPath}
          >
            <CategorySEOContent category="rarity" slug={rarity} />
          </CmsPageContent>
        )}
      </>
    );
  }

  const type = matchTypeSlug(slug);
  if (type) {
    const { page } = await searchParams;
    const initialPage = parseInitialPage(page);
    let items: ValueSheetItemResponseDto[] = [];
    try {
      items = await getValueSheetItemsCached(3600);
    } catch (e) {
      console.error(e);
      items = [];
    }
    return (
      <>
        <ValueSheetClient
          items={items}
          initialType={type}
          initialPage={initialPage}
        />
        {initialPage === 1 && (
          <CmsPageContent
            faqHeading={tCms("FAQ_TITLE")}
            locale={locale}
            path={cmsPath}
          >
            <CategorySEOContent category="type" slug={type.toLowerCase()} />
          </CmsPageContent>
        )}
      </>
    );
  }

  const { items, item } = await findBySlug(slug);
  if (!item) return notFound();

  const t = await getTranslations({
    locale,
    namespace: "PAGES.VALUE_SHEET.DETAIL_PAGE",
  });
  const [similar, priceHistory, tradeVolume, prediction] = await Promise.all([
    getSimilar(items, item),
    getPriceHistoryCached(item.id),
    getTradeVolumeCached(item.id),
    getPricePredictionCached(item.id),
    // Non-critical widget — never let a holders fetch failure fail the page prerender
    // getItemHoldersCached(item.id).catch(() => null),
  ]);
  const name = itemSeoName(item);

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: t("BREADCRUMBS.HOME"), href: "/" },
    { label: t("BREADCRUMBS.VALUES"), href: "/mm2-values" },
    { label: name, href: `/mm2-values/${slug}` as Href },
  ];

  const url = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${
    locale === "en" ? "" : `${locale}/`
  }mm2-values/${slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ItemPage",
        name,
        description: t("SEO_DESC", { name }),
        url,
        primaryImageOfPage: item.image
          ? { "@type": "ImageObject", url: item.image }
          : undefined,
      },
      generateBreadcrumbListSchema(breadcrumbItems, locale),
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <Client
        item={item}
        similar={similar}
        allItems={items}
        priceHistory={priceHistory}
        tradeVolume={tradeVolume}
        prediction={prediction}
        // holders={holders}
        breadcrumbs={
          <Breadcrumbs
            items={breadcrumbItems}
            locale={locale}
            renderSchema={false}
          />
        }
      />
      {/* CMS copy replaces the generated item FAQ rather than sitting alongside it — two FAQ
          lists on one page would also mean two FAQPage schemas. */}
      <CmsPageContent
        faqHeading={tCms("FAQ_TITLE")}
        locale={locale}
        path={cmsPath}
      >
        <ItemFaqSection item={item} />
      </CmsPageContent>
    </>
  );
}
