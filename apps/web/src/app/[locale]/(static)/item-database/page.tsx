import type { ItemSupplyResponseDto } from "@bloxswaps/dto";
import { env } from "@web/env.mts";
import ItemDatabaseSEOContent from "@web/src/app/[locale]/(static)/item-database/_components/ItemDatabaseSEOContent";
import Client from "@web/src/app/[locale]/(static)/item-database/client";
import JsonLd from "@web/src/components/JsonLd";
import { routing } from "@web/src/i18n/routing";
import { getItemSupplyCached } from "@web/src/lib/api/itemDatabase";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import { getTranslations } from "next-intl/server";

export const revalidate = 300;

function parseInitialPage(raw: string | string[] | undefined) {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const n = parseInt(value ?? "1", 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

export const generateMetadata = async ({
  params,
  searchParams,
}: PageProps<"/[locale]/item-database">) => {
  const { locale } = await params;
  const { page } = await searchParams;
  const currentPage = parseInitialPage(page);
  const t = await getTranslations({
    locale,
    namespace: "PAGES.ITEM_DATABASE",
  });
  const title = t.has("SEO.TITLE") ? t("SEO.TITLE") : t("TITLE");
  const description = t.has("SEO.DESC") ? t("SEO.DESC") : t("SUBTITLE");

  const canonical = generateCanonicalUrl(
    "/item-database",
    locale,
    routing.defaultLocale,
  );
  const languages = generateHreflangAlternates(
    "/item-database",
    routing.locales,
    routing.defaultLocale,
  );

  return generateSEO({
    title,
    description,
    alternates: { canonical, languages },
    robots:
      currentPage > 1
        ? { index: false, follow: true }
        : { index: true, follow: true },
    openGraph: { title, description },
    twitter: { title, description },
  });
};

export default async function ItemDatabasePage({
  searchParams,
}: PageProps<"/[locale]/item-database">) {
  const { page } = await searchParams;
  const initialPage = parseInitialPage(page);

  let items: ItemSupplyResponseDto[] = [];
  try {
    items = await getItemSupplyCached(300);
  } catch (e) {
    console.error(e);
    items = [];
  }

  const list = [...items]
    .sort((a, b) => b.circulatingSupply - a.circulatingSupply)
    .slice(0, 25)
    .map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.displayName,
      url: `${env.NEXT_PUBLIC_SITE_DOMAIN}/item-database/${item.slug}`,
    }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: list,
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <Client items={items} initialPage={initialPage} />
      <ItemDatabaseSEOContent />
    </>
  );
}
