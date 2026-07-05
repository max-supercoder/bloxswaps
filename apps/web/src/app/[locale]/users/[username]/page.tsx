import type { Locale } from "@web/src/i18n/utils";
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

  const metadata = generateSEO({
    title: t("TITLE", { username }),
    description: t("DESCRIPTION", { username }),
    robots: {
      index: false,
      follow: false,
    },
  });

  if (metadata.openGraph) metadata.openGraph.images = undefined;
  if (metadata.twitter) metadata.twitter.images = undefined;

  return metadata;
}

export default async function PublicProfilePage({ params }: PageProps) {
  const { username } = await params;
  return <PublicProfileClient username={username} />;
}
