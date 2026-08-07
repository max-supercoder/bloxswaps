import CmsPageContent from "@web/src/components/cms/CmsPageContent";
import { routing } from "@web/src/i18n/routing";
import { getPageContent } from "@web/src/lib/api/public-content";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import type { Locale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import TradingServersSEOContent from "./_components/TradingServersSEOContent";
import TradingServersClient from "./client";

export const revalidate = 86400;

// The CMS page whose copy, meta and FAQs override what this route ships with.
const TRADING_SERVERS_PAGE_PATH = "/mm2-trading-servers";

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) => {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "PAGES.TRADING_SERVERS.SEO",
  });

  // A page registered in the CMS owns its search snippet; the shipped i18n copy is the fallback.
  const cmsPage = await getPageContent(TRADING_SERVERS_PAGE_PATH, locale);
  const title = cmsPage?.metaTitle || t("TITLE");
  const description = cmsPage?.metaDescription || t("DESC");
  const canonical = generateCanonicalUrl(
    "/mm2-trading-servers",
    locale,
    routing.defaultLocale,
  );
  const languages = generateHreflangAlternates(
    "/mm2-trading-servers",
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

export default async function TradingServersPage() {
  const locale = await getLocale();
  const t = await getTranslations("PAGES.TRADING_SERVERS.SEO_CONTENT");

  return (
    <>
      <TradingServersClient />
      <CmsPageContent
        faqHeading={t("FAQ_TITLE")}
        locale={locale}
        path={TRADING_SERVERS_PAGE_PATH}
      >
        <TradingServersSEOContent />
      </CmsPageContent>
    </>
  );
}
