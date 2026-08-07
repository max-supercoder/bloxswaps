import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import Client from "@web/src/app/[locale]/(static)/mm2-trade-checker/client";
import CmsPageContent from "@web/src/components/cms/CmsPageContent";
import { routing } from "@web/src/i18n/routing";
import { getSiteItemsCached } from "@web/src/lib/api/inventory";
import { getPageContent } from "@web/src/lib/api/public-content";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import type { Locale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import TradeCheckerSEOContent from "./_components/TradeCheckerSEOContent";

export const revalidate = 3600;

// The CMS page whose copy, meta and FAQs override what this route ships with.
const TRADE_CHECKER_PAGE_PATH = "/mm2-trade-checker";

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

  // A page registered in the CMS owns its search snippet; the shipped i18n copy is the fallback.
  const cmsPage = await getPageContent(TRADE_CHECKER_PAGE_PATH, locale);
  const title = cmsPage?.metaTitle || t("TITLE");
  const description = cmsPage?.metaDescription || t("DESC");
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
    title,
    description,
    robots: { index: true, follow: true },
    alternates: {
      canonical,
      languages,
    },
    openGraph: {
      title,
      description,
      url: canonical,
      images: [{ url: "/images/og.jpg", alt: "BloxSwaps Logo" }],
    },
    twitter: {
      title,
      description,
      images: [{ url: "/images/og.jpg", alt: "BloxSwaps Logo" }],
    },
  });
};

export default async function TradeCheckerPage() {
  const locale = await getLocale();
  const t = await getTranslations("PAGES.TRADE_CHECKER.SEO_CONTENT");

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
      <CmsPageContent
        faqHeading={t("FAQ_TITLE")}
        locale={locale}
        path={TRADE_CHECKER_PAGE_PATH}
      >
        <TradeCheckerSEOContent />
      </CmsPageContent>
    </>
  );
}
