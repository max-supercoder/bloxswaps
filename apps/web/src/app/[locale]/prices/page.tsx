import { env } from '@web/env.mjs';
import { InventoryItem } from '@web/src/@types/api.responses';
import { getItems } from '@web/src/app/actions';
import PriceSheet from '@web/src/components/prices/PriceSheet';
import generateSEO from '@web/src/utils/seo';
import { getTranslations } from 'next-intl/server';

export const revalidate = 60;

export const generateMetadata = async () => {
  const t = await getTranslations('PAGES.SEO.DEFAULT');
  return generateSEO({
    title: `${t('TITLE')} | Price Sheet`,
    description:
      'Browse the latest item prices, availability, and market values. Filter and sort to find the best deals fast.',
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      title: 'Price Sheet',
      description: 'Up-to-date prices, availability and market values for all items on BloxSwaps.',
    },
    twitter: {
      title: 'Price Sheet',
      description: 'Up-to-date prices, availability and market values for all items on BloxSwaps.',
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
      price: `${i.currentPrices?.sellPrice ?? ''}`,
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
      <PriceSheet items={items} />
    </>
  );
}
