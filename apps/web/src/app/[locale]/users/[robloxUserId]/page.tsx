import type { Href } from "@web/data/Navigation";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import { routing } from "@web/src/i18n/routing";
import { getRobloxDisplayNameCached } from "@web/src/lib/api/roblox";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import generateSEO from "@web/src/utils/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import PublicProfileClient from "./client";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/users/[robloxUserId]">): Promise<Metadata> {
  const { robloxUserId, locale } = await params;
  if (!hasLocale(routing.locales, locale)) return notFound();

  const [t, displayName] = await Promise.all([
    getTranslations({ locale, namespace: "PUBLIC_PROFILE.SEO" }),
    getRobloxDisplayNameCached(robloxUserId),
  ]);
  const name = displayName ?? robloxUserId;

  return generateSEO({
    title: t("TITLE", { username: name }),
    description: t("DESCRIPTION", { username: name }),
    robots: {
      index: false,
      follow: false,
    },
  });
}

export default async function PublicProfilePage({
  params,
}: PageProps<"/[locale]/users/[robloxUserId]">) {
  const { locale, robloxUserId } = await params;
  if (!hasLocale(routing.locales, locale)) return notFound();

  const [t, displayName] = await Promise.all([
    getTranslations({ locale, namespace: "PUBLIC_PROFILE.BREADCRUMBS" }),
    getRobloxDisplayNameCached(robloxUserId),
  ]);

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: t("HOME"), href: "/" },
    {
      label: displayName ?? robloxUserId,
      href: `/users/${robloxUserId}` as Href,
    },
  ];

  return (
    <div className="w-full">
      <div className="mx-auto w-full max-w-5xl px-3 sm:px-0 pt-10 relative z-10">
        <Breadcrumbs items={breadcrumbItems} locale={locale} />
      </div>
      <PublicProfileClient robloxUserId={robloxUserId} />
    </div>
  );
}
