import type { InventoryItem } from '@web/src/@types/api.responses';
import Client from '@web/src/app/[locale]/trade/client';
import { getItems, getUserItems } from '@web/src/app/actions';
import ErrorDisplay from '@web/src/components/ui/common/ErrorDisplay';
import generateSEO from '@web/src/utils/seo';
import { isAxiosError } from 'axios';
import { getTranslations } from 'next-intl/server';

export const generateMetadata = async () => {
  const t = await getTranslations('PAGES.SEO.DEFAULT');

  return generateSEO({
    title: t('TITLE'),
    description: t('DESC'),
    robots: {
      index: false,
      follow: false,
    },
  });
};

export const dynamic = 'auto';

const Index = async () => {
  const t = await getTranslations();
  let userInventory: InventoryItem[] = [];

  try {
    userInventory = await getUserItems();
  } catch (e) {
    if (isAxiosError(e)) {
      if (e.response?.status === 403) {
        userInventory = [];
      } else {
        throw e;
      }
    }
  }
  try {
    const items = await getItems();

    return <Client items={items} userInventory={userInventory} />;
  } catch (error: unknown) {
    console.error('Error fetching items:', error); // Log the full error server-side

    // Pass only serializable data to the client component
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorDetails =
      process.env.NODE_ENV === 'development' && error instanceof Error ? error.stack : undefined; // Optionally pass stack in dev

    return (
      <ErrorDisplay
        message={errorMessage || t('PAGES.TRADE.ERRORS.TRADE_LOADING_ERROR_MESSAGE')}
        returnLink="/"
        returnText={t('COMMON.RETURN_TO_HOME')}
        showDetails={!!errorDetails}
        title={t('PAGES.TRADE.ERRORS.TRADE_LOADING_ERROR')}
      />
    );
  }
};

export default Index;
