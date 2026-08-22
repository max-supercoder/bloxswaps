import type { ValueSheetItemResponseDto } from "@bloxswaps/dto";
import { routing } from "@web/src/i18n/routing";
import { getValueSheetItemsCached } from "@web/src/lib/api/itemDatabase";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import Client from "./client";

export const revalidate = 3600;

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) => {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "PAGES.INVENTORY_TRACKER.SEO",
  });
  const canonical = generateCanonicalUrl(
    "/inventory-tracker",
    locale,
    routing.defaultLocale,
  );
  const languages = generateHreflangAlternates(
    "/inventory-tracker",
    routing.locales,
    routing.defaultLocale,
  );

  return generateSEO({
    title: t("TITLE"),
    description: t("DESC"),
    robots: { index: true, follow: true },
    alternates: { canonical, languages },
    openGraph: {
      title: t("TITLE"),
      description: t("DESC"),
      url: canonical,
      images: [{ url: "/images/og.jpg", alt: "BloxSwaps Logo" }],
    },
    twitter: {
      title: t("TITLE"),
      description: t("DESC"),
      images: [{ url: "/images/og.jpg", alt: "BloxSwaps Logo" }],
    },
  });
};

export default async function InventoryTrackerPage() {
  let items: ValueSheetItemResponseDto[] = [];
  try {
    items = await getValueSheetItemsCached();
  } catch (error) {
    console.error(error);
  }

  return <Client items={items} />;
}
