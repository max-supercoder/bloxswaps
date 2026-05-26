import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import { env } from "@web/env.mts";
import ValueSheetClient from "@web/src/app/[locale]/(static)/mm2-values/client";
import JsonLd from "@web/src/components/JsonLd";
import { itemSlug } from "@web/src/components/value-sheet/utils";
import { routing } from "@web/src/i18n/routing";
import { getSiteItemsCached } from "@web/src/lib/api/inventory";
import { ItemRarity } from "@web/src/utils/constants";
import generateSEO from "@web/src/utils/seo";
import Decimal from "decimal.js";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import Client from "./client";

export const revalidate = 3600;
export const dynamicParams = true;

const SIMILAR_LIMIT = 6;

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

function titleCase(input: string) {
  return input.charAt(0).toUpperCase() + input.slice(1).toLowerCase();
}

async function findBySlug(slug: string) {
  const items = await getSiteItemsCached(3600);
  const decoded = decodeURIComponent(slug).toLowerCase();
  const item = items.find((i) => itemSlug(i.displayName, i.chroma) === decoded);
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

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/mm2-values/[slug]">) {
  const { slug, locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "PAGES.VALUE_SHEET.DETAIL_PAGE",
  });

  const rarity = matchRaritySlug(slug);
  if (rarity) {
    const tRarity = await getTranslations({
      locale,
      namespace: "PAGES.VALUE_SHEET.RARITY_PAGE",
    });
    const name = titleCase(rarity);
    const title = tRarity("SEO_TITLE", { rarity: name });
    const description = tRarity("SEO_DESC", { rarity: name });
    const canonical = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${
      locale === "en" ? "" : `${locale}/`
    }mm2-values/${rarity}`;
    return generateSEO({
      title,
      description,
      alternates: { canonical },
      robots: { index: true, follow: true },
      openGraph: { title, description },
      twitter: { title, description },
    });
  }

  const type = matchTypeSlug(slug);
  if (type) {
    const tType = await getTranslations({
      locale,
      namespace: "PAGES.VALUE_SHEET.TYPE_PAGE",
    });
    const title = tType("SEO_TITLE", { type });
    const description = tType("SEO_DESC", { type });
    const canonical = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${
      locale === "en" ? "" : `${locale}/`
    }mm2-values/${type.toLowerCase()}`;
    return generateSEO({
      title,
      description,
      alternates: { canonical },
      robots: { index: true, follow: true },
      openGraph: { title, description },
      twitter: { title, description },
    });
  }

  const { item } = await findBySlug(slug);
  if (!item) {
    return {
      title: t("NOT_FOUND_TITLE"),
      robots: { index: false, follow: false },
    };
  }

  const name = item.chroma ? `Chroma ${item.displayName}` : item.displayName;
  const price = new Decimal(item.currentPrices?.marketPrice ?? 0).toNumber();
  const title = t("SEO_TITLE", { name });
  const description = t("SEO_DESC", {
    name,
    price: price.toLocaleString(),
  });
  const canonical = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${
    locale === "en" ? "" : `${locale}/`
  }mm2-values/${slug}`;

  return generateSEO({
    title,
    description,
    alternates: { canonical },
    robots: { index: true, follow: true },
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
    return [
      ...rarityParams,
      ...typeParams,
      ...items.map((i) => ({ slug: itemSlug(i.displayName, i.chroma) })),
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

  const rarity = matchRaritySlug(slug);
  if (rarity) {
    const { page } = await searchParams;
    const initialPage = parseInitialPage(page);
    let items: ItemDetailsQuantityResponseDto[] = [];
    try {
      items = await getSiteItemsCached(3600);
    } catch (e) {
      console.error(e);
      items = [];
    }
    return (
      <ValueSheetClient
        items={items}
        initialRarity={rarity}
        initialPage={initialPage}
      />
    );
  }

  const type = matchTypeSlug(slug);
  if (type) {
    const { page } = await searchParams;
    const initialPage = parseInitialPage(page);
    let items: ItemDetailsQuantityResponseDto[] = [];
    try {
      items = await getSiteItemsCached(3600);
    } catch (e) {
      console.error(e);
      items = [];
    }
    return (
      <ValueSheetClient
        items={items}
        initialType={type}
        initialPage={initialPage}
      />
    );
  }

  const { items, item } = await findBySlug(slug);
  if (!item) return notFound();

  const similar = similarItems(items, item);
  const name = item.chroma ? `Chroma ${item.displayName}` : item.displayName;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    image: item.image ? [item.image] : undefined,
    description: item.type ? `${name} — ${item.type}` : name,
    offers: {
      "@type": "Offer",
      priceCurrency: "USD",
      price: `${item.currentPrices?.marketPrice ?? ""}`,
      url: `${env.NEXT_PUBLIC_SITE_DOMAIN}/${
        locale === "en" ? "" : `${locale}/`
      }mm2-values/${slug}`,
    },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <Client item={item} similar={similar} allItems={items} />
    </>
  );
}
