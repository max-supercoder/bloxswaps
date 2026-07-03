import type { GiveawayResponseDto } from "@bloxswaps/dto";
import env from "@web/env.mts";
import {
  getActiveGiveawaysCached,
  getRecentWinnersCached,
} from "@web/src/lib/api/giveaway";
import generateSEO from "@web/src/utils/seo";
import { getTranslations } from "next-intl/server";
import GiveawaySEOContent from "./_components/GiveawaySEOContent";
import GiveawayPageClient from "./client";

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/free-mm2-items">) => {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "GIVEAWAY.META" });
  const url = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${locale === "en" ? "" : `${locale}/`}free-mm2-items`;

  return generateSEO({
    title: t("TITLE"),
    description: t("DESCRIPTION"),
    keywords: t("KEYWORDS"),
    alternates: {
      canonical: url,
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
