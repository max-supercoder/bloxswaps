import Client from "@web/src/app/[locale]/trade-mm2/client";
import generateSEO from "@web/src/utils/seo";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import TradePageLoader from "./_components/TradePageLoader";
import TradeSEOContent from "./_components/TradeSEOContent";

export const generateMetadata = async ({
  params,
  searchParams,
}: PageProps<"/[locale]/trade-mm2">) => {
  const t = await getTranslations("PAGES.TRADE.SEO");
  const { locale } = await params;
  const hasQuery = Object.keys(await searchParams).length > 0;
  return generateSEO({
    title: t("TITLE"),
    description: t("DESC"),
    robots: hasQuery
      ? { index: false, follow: true }
      : { index: true, follow: true },
    alternates: {
      canonical: `${process.env.NEXT_PUBLIC_SITE_DOMAIN}/${locale === "en" ? "" : `${locale}/`}trade-mm2`,
      languages: {
        en: `${process.env.NEXT_PUBLIC_SITE_DOMAIN}/trade-mm2`,
        fr: `${process.env.NEXT_PUBLIC_SITE_DOMAIN}/fr/trade-mm2`,
        pl: `${process.env.NEXT_PUBLIC_SITE_DOMAIN}/pl/trade-mm2`,
        pt: `${process.env.NEXT_PUBLIC_SITE_DOMAIN}/pt/trade-mm2`,
        ru: `${process.env.NEXT_PUBLIC_SITE_DOMAIN}/ru/trade-mm2`,
        de: `${process.env.NEXT_PUBLIC_SITE_DOMAIN}/de/trade-mm2`,
        es: `${process.env.NEXT_PUBLIC_SITE_DOMAIN}/es/trade-mm2`,
        "x-default": `${process.env.NEXT_PUBLIC_SITE_DOMAIN}/trade-mm2`,
      },
    },
  });
};

export const dynamic = "auto";

const Index = () => {
  return (
    <>
      <Suspense fallback={<TradePageLoader />}>
        <Client />
      </Suspense>
      <TradeSEOContent />
    </>
  );
};

export default Index;
