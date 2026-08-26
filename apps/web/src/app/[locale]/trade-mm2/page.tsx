import Client from "@web/src/app/[locale]/trade-mm2/client";
import { getCurrentUser } from "@web/src/app/actions";
import { AuthBootstrap } from "@web/src/components/auth/AuthBootstrap";
import { routing } from "@web/src/i18n/routing";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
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

// Suspended on its own so the page shell streams without waiting on the refresh-cookie exchange
async function SeedAuth() {
  return <AuthBootstrap user={await getCurrentUser()} />;
}

const Index = () => {
  return (
    <>
      <Suspense fallback={null}>
        <SeedAuth />
      </Suspense>
      <Suspense fallback={<TradePageLoader />}>
        <Client />
      </Suspense>
      <TradeSEOContent />
    </>
  );
};

export default Index;
