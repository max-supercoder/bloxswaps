import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { routing } from "@web/src/i18n/routing";
import {
  getActiveGiveawaysCached,
  getRecentWinnersCached,
} from "@web/src/lib/api/giveaway";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import { getTranslations } from "next-intl/server";
import GiveawaySEOContent from "./_components/GiveawaySEOContent";
import GiveawayPageClient from "./client";

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/free-mm2-items">) => {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "GIVEAWAY.META" });
  const canonical = generateCanonicalUrl(
    "/free-mm2-items",
    locale,
    routing.defaultLocale,
  );
  const languages = generateHreflangAlternates(
    "/free-mm2-items",
    routing.locales,
    routing.defaultLocale,
  );

  return generateSEO({
    title: t("TITLE"),
    description: t("DESCRIPTION"),
    keywords: t("KEYWORDS"),
    alternates: {
      canonical,
      languages,
    },
  });
};

export default async function GiveawayPage({
  params,
}: PageProps<"/[locale]/free-mm2-items">) {
  const { locale } = await params;
  const [giveaways, winners] = await Promise.all([
    getActiveGiveawaysCached(locale).catch((e) => {
      console.error(e);
      return undefined;
    }),
    getRecentWinnersCached().catch((e) => {
      console.error(e);
      return [] as GiveawayResponseDto[];
    }),
  ]);

  return (
    <>
      <GiveawayPageClient giveaways={giveaways} winners={winners} />
      <GiveawaySEOContent />
    </>
  );
}
