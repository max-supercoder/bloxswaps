import type { GiveawayResponseDto } from "@bloxswaps/dto";
import env from "@web/env.mts";
import { getActiveGiveawaysCached } from "@web/src/lib/api/giveaway";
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
  let initialGiveaways: GiveawayResponseDto[] | undefined;
  try {
    initialGiveaways = await getActiveGiveawaysCached(locale);
  } catch (e) {
    console.error(e);
  }

  return (
    <>
      <GiveawayPageClient initialGiveaways={initialGiveaways} />
      <GiveawaySEOContent />
    </>
  );
}
