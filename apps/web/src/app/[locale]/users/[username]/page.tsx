import type { Href } from "@web/data/Navigation";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import type { Locale } from "@web/src/i18n/utils";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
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
  const { locale, username } = await params;
  const t = await getTranslations({
    locale,
    namespace: "PUBLIC_PROFILE.BREADCRUMBS",
  });

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: t("HOME"), href: "/" },
    { label: username, href: `/users/${username}` as Href },
  ];

  return (
    <div className="w-full">
      <div className="mx-auto w-full max-w-5xl px-3 sm:px-0 pt-10 relative z-10">
        <Breadcrumbs items={breadcrumbItems} locale={locale} />
      </div>
      <PublicProfileClient username={username} />
    </div>
  );
}
