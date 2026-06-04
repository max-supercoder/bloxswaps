import type { GiveawayResponseDto } from "@bloxswaps/dto";
import env from "@web/env.mts";
import type { Locale } from "@web/src/i18n/utils";
import { getActiveGiveawaysCached } from "@web/src/lib/api/giveaway";
import generateSEO from "@web/src/utils/seo";
import { getTranslations } from "next-intl/server";
import GiveawaySEOContent from "./_components/GiveawaySEOContent";
import GiveawayPageClient from "./client";

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) => {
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

export default async function GiveawayPage() {
  let initialGiveaways: GiveawayResponseDto[] | undefined;
  try {
    initialGiveaways = await getActiveGiveawaysCached();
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
