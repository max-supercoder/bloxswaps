import type { Locale } from "@web/src/i18n/utils";
import generateSEO, { generateCanonicalUrl } from "@web/src/utils/seo";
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

  // Point both og:image and twitter:image at the co-located dynamic route. Setting it
  // explicitly (rather than relying on the opengraph-image file convention) is required
  // because generateSEO always defines openGraph.images, which otherwise suppresses it.
  const ogImageUrl = generateCanonicalUrl(
    `/users/${username}/opengraph-image`,
    locale,
  );
  if (metadata.openGraph)
    metadata.openGraph.images = [{ url: ogImageUrl, width: 1200, height: 630 }];
  if (metadata.twitter) metadata.twitter.images = [ogImageUrl];

  return metadata;
}

export default async function PublicProfilePage({ params }: PageProps) {
  const { username } = await params;
  return <PublicProfileClient username={username} />;
}
