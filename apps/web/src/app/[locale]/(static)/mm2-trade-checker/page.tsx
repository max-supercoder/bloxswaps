import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import Client from "@web/src/app/[locale]/(static)/mm2-trade-checker/client";
import { routing } from "@web/src/i18n/routing";
import { getSiteItemsCached } from "@web/src/lib/api/inventory";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import TradeCheckerSEOContent from "./_components/TradeCheckerSEOContent";

export const revalidate = 3600;

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) => {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "PAGES.TRADE_CHECKER.SEO",
  });
  const canonical = generateCanonicalUrl(
    "/mm2-trade-checker",
    locale,
    routing.defaultLocale,
  );
  const languages = generateHreflangAlternates(
    "/mm2-trade-checker",
    routing.locales,
    routing.defaultLocale,
  );

  return generateSEO({
    title: t("TITLE"),
    description: t("DESC"),
    robots: { index: true, follow: true },
    alternates: {
      canonical,
      languages,
    },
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

export default async function TradeCheckerPage() {
  let items: ItemDetailsQuantityResponseDto[] = [];
  try {
    items = await getSiteItemsCached(3600);
  } catch (e) {
    console.error(e);
    items = [];
  }

  return (
    <>
      <Client items={items} />
      <TradeCheckerSEOContent />
    </>
  );
}
