import type { Locale } from "@web/src/i18n/request";
import generateSEO from "@web/src/utils/seo";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import PublicProfileClient from "./client";

interface PageProps {
  params: Promise<{ locale: Locale; username: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { username, locale } = await params;
  const t = await getTranslations({ locale, namespace: "PUBLIC_PROFILE.SEO" });

  return generateSEO({
    title: t("TITLE", { username }),
    description: t("DESCRIPTION", { username }),
    robots: {
      index: false,
      follow: false,
    },
  });
}

export default async function PublicProfilePage({ params }: PageProps) {
  const { username } = await params;
  return <PublicProfileClient username={username} />;
}
