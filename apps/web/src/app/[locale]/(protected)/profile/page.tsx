import { redirect } from "@web/src/i18n/navigation";
import type { Locale } from "@web/src/i18n/request";
import generateSEO from "@web/src/utils/seo";
import { isAxiosError } from "axios";
import { unauthorized } from "next/navigation";
import { getSession, getUserAffiliateCode } from "../../../actions";
import ErrorPage from "../../error";
import ProfileClient from "./client";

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
}

export default async function ProfilePage({ params }: PageProps) {
  const { locale } = await params;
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
    return <ProfileClient affiliateCode={affiliateCode || ""} />;
  } catch (error) {
    if (isAxiosError(error)) {
      return (
        <ErrorPage
          error={error}
          reset={() => redirect({ href: "/", locale })}
        />
      );
    }
    return <ProfileClient affiliateCode="" />;
  }
}
