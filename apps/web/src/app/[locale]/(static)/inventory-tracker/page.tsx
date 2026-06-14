import type { LeaderboardEntryResponseDto } from "@bloxswaps/dto";
import { routing } from "@web/src/i18n/routing";
import { getInventoryLeaderboardCached } from "@web/src/lib/api/leaderboard";
import generateSEO, {
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import { getTranslations } from "next-intl/server";
import InventoryTrackerClient from "./client";

export const revalidate = 3600;

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/inventory-tracker">) => {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "INVENTORY_TRACKER.SEO",
  });

  const canonical = generateCanonicalUrl(
    "/inventory-tracker",
    locale,
    routing.defaultLocale,
  );
  const languages = generateHreflangAlternates(
    "/inventory-tracker",
    routing.locales,
    routing.defaultLocale,
  );

  return generateSEO({
    title: t("TITLE"),
    description: t("DESCRIPTION"),
    alternates: { canonical, languages },
    openGraph: { title: t("TITLE"), description: t("DESCRIPTION") },
    twitter: { title: t("TITLE"), description: t("DESCRIPTION") },
  });
};

export default async function InventoryTrackerPage() {
  let leaderboard: LeaderboardEntryResponseDto[] = [];
  try {
    leaderboard = await getInventoryLeaderboardCached();
  } catch (error) {
    console.error(error);
  }

  return <InventoryTrackerClient initialLeaderboard={leaderboard} />;
}
