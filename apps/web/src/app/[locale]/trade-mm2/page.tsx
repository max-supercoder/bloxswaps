import Client from "@web/src/app/[locale]/trade-mm2/client";
import generateSEO from "@web/src/utils/seo";
import { getTranslations } from "next-intl/server";
import TradeSEOContent from "./_components/TradeSEOContent";

export const generateMetadata = async () => {
  const t = await getTranslations("PAGES.SEO.DEFAULT");

  return generateSEO({
    title: t("TITLE"),
    description: t("DESC"),
    robots: {
      index: true,
      follow: true,
    },
  });
};

export const dynamic = "auto";

const Index = () => {
  return (
    <>
      <Client />
      <TradeSEOContent />
    </>
  );
};

export default Index;
