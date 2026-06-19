import type { Href } from "@web/data/Navigation";
import { env } from "@web/env.mts";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import JsonLd from "@web/src/components/JsonLd";
import {
  itemHrefSlug,
  itemSeoName,
} from "@web/src/components/value-sheet/utils";
import { routing } from "@web/src/i18n/routing";
import {
  getItemHoldersCached,
  getItemSupplyCached,
} from "@web/src/lib/api/itemDatabase";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import generateSEO, {
  generateBreadcrumbListSchema,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import Client from "./client";

export const revalidate = 300;
export const dynamicParams = true;

// Cap pre-rendered detail pages; the rest render on demand via ISR.
const STATIC_ITEM_LIMIT = 100;

async function findBySlug(slug: string) {
  const items = await getItemSupplyCached(300);
  const decoded = decodeURIComponent(slug).toLowerCase();
  return items.find((item) => itemHrefSlug(item) === decoded);
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/item-database/[slug]">) {
  const { slug, locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "PAGES.ITEM_DATABASE.DETAIL",
  });

  const item = await findBySlug(slug);
  if (!item) {
    return {
      title: t("NOT_FOUND_TITLE"),
      robots: { index: false, follow: false },
    };
  }

  const name = itemSeoName(item);
  const title = t("SEO_TITLE", { name });
  const description = t("SEO_DESC", { name });
  const canonical = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${
    locale === "en" ? "" : `${locale}/`
  }item-database/${slug}`;
  const languages = generateHreflangAlternates(
    `/item-database/${slug}`,
    routing.locales,
    routing.defaultLocale,
  );

  return generateSEO({
    title,
    description,
    alternates: { canonical, languages },
    openGraph: {
      title,
      description,
      images: item.image ? [{ url: item.image, alt: name }] : undefined,
    },
    twitter: { title, description },
  });
}

export async function generateStaticParams() {
  try {
    const items = await getItemSupplyCached(300);
    return [...items]
      .sort((a, b) => b.circulatingSupply - a.circulatingSupply)
      .slice(0, STATIC_ITEM_LIMIT)
      .map((item) => ({ slug: itemHrefSlug(item) }));
  } catch {
    return [];
  }
}

export default async function ItemDatabaseDetailPage({
  params,
}: PageProps<"/[locale]/item-database/[slug]">) {
  const { slug, locale } = await params;
  if (!hasLocale(routing.locales, locale)) return notFound();

  const item = await findBySlug(slug);
  if (!item) return notFound();

  // Seed holders server-side so the list renders without client JS.
  const initialHolders = await getItemHoldersCached(item.id).catch(
    () => undefined,
  );

  const t = await getTranslations({
    locale,
    namespace: "PAGES.ITEM_DATABASE.DETAIL",
  });
  const name = itemSeoName(item);

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: t("BREADCRUMBS.HOME"), href: "/" },
    { label: t("BREADCRUMBS.DATABASE"), href: "/item-database" },
    { label: name, href: `/item-database/${slug}` as Href },
  ];

  const url = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${
    locale === "en" ? "" : `${locale}/`
  }item-database/${slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ItemPage",
        name,
        description: t("SEO_DESC", { name }),
        url,
        primaryImageOfPage: item.image
          ? { "@type": "ImageObject", url: item.image }
          : undefined,
      },
      generateBreadcrumbListSchema(breadcrumbItems, locale),
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <Client
        item={item}
        initialHolders={initialHolders}
        breadcrumbs={
          <Breadcrumbs
            items={breadcrumbItems}
            locale={locale}
            renderSchema={false}
          />
        }
      />
    </>
  );
}
