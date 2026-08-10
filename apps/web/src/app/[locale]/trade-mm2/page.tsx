import Client from "@web/src/app/[locale]/trade-mm2/client";
import CmsPageContent from "@web/src/components/cms/CmsPageContent";
import { routing } from "@web/src/i18n/routing";
import { getPageContent } from "@web/src/lib/api/public-content";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import TradePageLoader from "./_components/TradePageLoader";
import TradeSEOContent from "./_components/TradeSEOContent";

// The CMS page whose copy, meta and FAQs override what this route ships with.
const TRADE_PAGE_PATH = "/trade-mm2";

export const generateMetadata = async ({
  params,
  searchParams,
}: PageProps<"/[locale]/trade-mm2">) => {
  const t = await getTranslations("PAGES.TRADE.SEO");
  const { locale } = await params;
  const hasQuery = Object.keys(await searchParams).length > 0;

  // A page registered in the CMS owns its search snippet; the shipped i18n copy is the fallback.
  const cmsPage = await getPageContent(TRADE_PAGE_PATH, locale);

  return generateSEO({
    title: cmsPage?.metaTitle || t("TITLE"),
    description: cmsPage?.metaDescription || t("DESC"),
    robots: hasQuery
      ? { index: false, follow: true }
      : { index: true, follow: true },
    alternates: {
      canonical: generateCanonicalUrl(
        "/trade-mm2",
        locale,
        routing.defaultLocale,
      ),
      languages: generateHreflangAlternates(
        "/trade-mm2",
        routing.locales,
        routing.defaultLocale,
      ),
    },
  });
};

export const dynamic = "auto";

const Index = async () => {
  const locale = await getLocale();
  const t = await getTranslations("PAGES.TRADE.SEO_CONTENT");

  return (
    <>
      <Suspense fallback={<TradePageLoader />}>
        <Client />
      </Suspense>
      <CmsPageContent
        faqHeading={t("FAQ_TITLE")}
        locale={locale}
        path={TRADE_PAGE_PATH}
      >
        <TradeSEOContent />
      </CmsPageContent>
    </>
  );
};

export default Index;
