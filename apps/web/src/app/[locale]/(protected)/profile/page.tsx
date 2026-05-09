import { redirect } from "@web/src/i18n/navigation";
import type { Locale } from "@web/src/i18n/utils";
import generateSEO from "@web/src/utils/seo";
import { isAxiosError } from "axios";
import { unauthorized } from "next/navigation";
import { getSession, getUserAffiliateCode } from "../../../actions";
import ErrorPage from "../../error";
import ProfileClient from "./client";

type ProfileTab = Parameters<typeof ProfileClient>[0]["initialTab"];

export const generateMetadata = async () => {
  return generateSEO({
    title: "Profile - BloxSwaps",
    description:
      "View your BloxSwaps profile, trade history, affiliate stats, and transactions.",
    robots: {
      index: false,
      follow: false,
    },
  });
};

interface PageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    tab?: string | string[];
  }>;
}

const PROFILE_TAB_KEYS = new Set<ProfileTab>([
  "overview",
  "transactions",
  "trade-history",
  "affiliate",
  "settings",
]);

function resolveInitialProfileTab(
  tab: string | string[] | undefined,
): ProfileTab {
  const value = Array.isArray(tab) ? tab[0] : tab;

  if (value && PROFILE_TAB_KEYS.has(value as ProfileTab)) {
    return value as ProfileTab;
  }

  return "overview";
}

export default async function ProfilePage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  const query = await searchParams;
  const initialTab = resolveInitialProfileTab(query.tab);
  try {
    const session = await getSession();
    if (!session?.user) {
      return unauthorized();
    }
  } catch (error) {
    if (isAxiosError(error)) {
      if (error.response?.status === 403) {
        return unauthorized();
      }
      return (
        <ErrorPage
          error={error}
          reset={() => redirect({ href: "/", locale })}
        />
      );
    }
    throw error;
  }

  try {
    const affiliateCode = await getUserAffiliateCode();
    return (
      <ProfileClient
        affiliateCode={affiliateCode || ""}
        initialTab={initialTab}
      />
    );
  } catch (error) {
    if (isAxiosError(error)) {
      return (
        <ErrorPage
          error={error}
          reset={() => redirect({ href: "/", locale })}
        />
      );
    }
    return <ProfileClient affiliateCode="" initialTab={initialTab} />;
  }
}
