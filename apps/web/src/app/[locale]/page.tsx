import env from "@web/env.mjs";
import { routing } from "@web/src/i18n/routing";
import generateSEO from "@web/src/utils/seo";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MdChevronLeft, MdChevronRight } from "react-icons/md";
import HeroSection from "./_components/HeroSection";

export const generateMetadata = async ({ params }: PageProps<"/[locale]">): Promise<Metadata> => {
  const t = await getTranslations("PAGES.SEO.DEFAULT");
  const { locale } = await params;
  const currentLocale = locale;

  const siteDomain = env.NEXT_PUBLIC_SITE_DOMAIN || "";

  const getLocalePath = (locale: string) => {
    return locale === "en" ? "" : `/${locale}`;
  };

  const canonicalUrl = `${siteDomain}${getLocalePath(currentLocale)}`;
  const ogImageUrl = `${siteDomain}/images/og.jpg`;

  const languages = Object.fromEntries(
    routing.locales.map((lang) => [lang, `${siteDomain}${getLocalePath(lang)}`]),
  );

  const title = t("TITLE");
  const description = t("DESC");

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
      siteName: t("SITE_NAME"),
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${title} - ${t("OG_IMAGE_ALT_SUFFIX")}`,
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
  // const t = await getTranslations();
  return (
    <div className="h-full w-full">
      {/* <div className="absolute inset-0 bg-linear-to-br from-red-900/30 via-pink-900/20 to-transparent blur-3xl" /> */}
      <HeroSection />
      <section className="h-96 w-full px-16 xl:px-56 2xl:px-72 py-16">
        <div className="h-fit flex items-start justify-between">
          <h2 className="text-2xl font-semibold max-w-3/4">
            OUR <span className="text-accent">MOST TRADED MM2</span> ITEMS
          </h2>
          <div className="h-10 flex gap-3">
            <button
              className="h-full w-10 bg-[#23283A] rounded-md flex items-center justify-center cursor-pointer"
              type="button"
            >
              <MdChevronLeft size={16} />
            </button>
            <button
              className="h-full w-10 bg-[#23283A] rounded-md flex items-center justify-center cursor-pointer"
              type="button"
            >
              <MdChevronRight size={16} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
