import { toHreflang } from "@web/data/i18n-shared.config";
import env from "@web/env.mts";
import JsonLd from "@web/src/components/JsonLd";
import { routing } from "@web/src/i18n/routing";
import {
  getHomepageStatsCached,
  getTopItemsCached,
} from "@web/src/lib/api/stats";
import generateSEO, { generateOrganizationSchema } from "@web/src/utils/seo";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import CreatorsSection from "./_components/CreatorsSection";
import CTASection from "./_components/CTASection";
import ExpandedFAQsSEOSection from "./_components/ExpandedFAQsSEOSection";
import HeroSection from "./_components/HeroSection";
import HomeFAQSection from "./_components/HomeFAQSection";
import HowItWorksSection from "./_components/HowItWorksSection";
import LatestBlogsSection from "./_components/LatestBlogsSection";
import MostTradedSection from "./_components/MostTradedSection";

export const revalidate = 3600;

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> => {
  const t = await getTranslations("PAGES");
  const { locale } = await params;
  const currentLocale = locale;

  const siteDomain = env.NEXT_PUBLIC_SITE_DOMAIN || "";

  const getLocalePath = (locale: string) => {
    return locale === "en" ? "" : `/${locale}`;
  };

  const canonicalUrl = `${siteDomain}${getLocalePath(currentLocale)}`;
  const ogImageUrl = `${siteDomain}/images/og.jpg`;

  const languages: Record<string, string> = Object.fromEntries(
    routing.locales.map((lang) => [
      toHreflang(lang),
      `${siteDomain}${getLocalePath(lang)}`,
    ]),
  );
  languages["x-default"] =
    `${siteDomain}${getLocalePath(routing.defaultLocale)}`;

  const title = t("HOME_PAGE.SEO.TITLE");
  const description = t("HOME_PAGE.SEO.DESC");

  return generateSEO({
    metadataBase: new URL(siteDomain),
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      languages,
    },
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: t("SEO.DEFAULT.SITE_NAME"),
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${title} - ${t("SEO.DEFAULT.OG_IMAGE_ALT_SUFFIX")}`,
        },
      ],
      type: "website",
      locale: currentLocale,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  });
};

export default async function HomePage() {
  const [stats, topItems] = await Promise.all([
    getHomepageStatsCached(),
    getTopItemsCached(),
  ]);

  return (
    <div className="h-full w-full flex flex-col items-center justify-center gap-16">
      <JsonLd data={generateOrganizationSchema()} />
      {/* <div className="absolute inset-0 bg-linear-to-br from-red-900/30 via-pink-900/20 to-transparent blur-3xl" /> */}
      <HeroSection stats={stats} />
      <MostTradedSection items={topItems} />
      <HowItWorksSection />
      <CreatorsSection />
      <LatestBlogsSection />
      <HomeFAQSection />
      <CTASection />
      <ExpandedFAQsSEOSection />
    </div>
  );
}
