import { env } from '@web/env.mjs';
import { InventoryItem } from '@web/src/@types/api.responses';
import Client from '@web/src/app/[locale]/prices/client';
import { getItems } from '@web/src/app/actions';
import generateSEO from '@web/src/utils/seo';
import { getTranslations } from 'next-intl/server';

export const revalidate = 60;

export const generateMetadata = async () => {
  const tDefault = await getTranslations('PAGES.SEO.DEFAULT');
  const tPrices = await getTranslations('PAGES.PRICES');
  return generateSEO({
    title: `${tDefault('TITLE')} | ${tPrices('TITLE')}`,
    description: tPrices('SUBTITLE'),
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      title: tPrices('TITLE'),
      description: tPrices('SUBTITLE'),
    },
    twitter: {
      title: tPrices('TITLE'),
      description: tPrices('SUBTITLE'),
    },
  });
};

export default async function PricesPage() {
  let items: InventoryItem[] = [];
  try {
    items = await getItems();
  } catch (e) {
    // If the API fails, render an empty table; the layout already handles errors globally
    items = [];
  }

  // Add basic ItemList structured data for SEO
  const list = items.slice(0, 200).map((i, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    name: i.displayName,
    image: i.image,
    offers: {
      '@type': 'Offer',
      price: `${i.currentPrices?.marketPrice ?? ''}`,
      availability: i.availableQuantity > 0 ? 'InStock' : 'OutOfStock',
      url: `${env.NEXT_PUBLIC_SITE_DOMAIN}/prices`,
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
