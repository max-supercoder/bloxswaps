import { env } from '@web/env.mjs';
import { InventoryItem } from '@web/src/@types/api.responses';
import Client from '@web/src/app/[locale]/values/client';
import { getSiteItemsCached } from '@web/src/lib/api/inventory';
import generateSEO from '@web/src/utils/seo';
import { getTranslations } from 'next-intl/server';

export const revalidate = 3600;

export const generateMetadata = async () => {
  const tDefault = await getTranslations('PAGES.SEO.DEFAULT');
  const tValueSheet = await getTranslations('PAGES.VALUE_SHEET');
  return generateSEO({
    title: `${tDefault('TITLE')} | ${tValueSheet('TITLE')}`,
    description: tValueSheet('SUBTITLE'),
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      title: tValueSheet('TITLE'),
      description: tValueSheet('SUBTITLE'),
    },
    twitter: {
      title: tValueSheet('TITLE'),
      description: tValueSheet('SUBTITLE'),
    },
  });
};

export default async function ValueSheetPage() {
  let items: InventoryItem[] = [];
  try {
    items = await getSiteItemsCached(3600);
  } catch (e) {
    // If the API fails, render an empty table; the layout already handles errors globally
    items = [];
  }

  // Add compact ItemList structured data for SEO (limit to reduce HTML size)
  const list = items.slice(0, 25).map((i, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    name: i.displayName,
    offers: {
      '@type': 'Offer',
      price: `${i.currentPrices?.marketPrice ?? ''}`,
      url: `${env.NEXT_PUBLIC_SITE_DOMAIN}/values`,
    },
  }));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: list,
  };

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        type="application/ld+json"
      />

      <Client items={items} />
    </>
  );
}
