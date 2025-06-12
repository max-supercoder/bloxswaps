import Client from '@web/src/app/[locale]/trade/client';
import { getItems, getUserItems } from '@web/src/app/actions';
import ErrorDisplay from '@web/src/components/ui/common/ErrorDisplay';
import generateSEO from '@web/src/utils/seo';
import { getTranslations } from 'next-intl/server';

export const generateMetadata = async () => {
  const t = await getTranslations('PAGES.TRADE.SEO');

  return generateSEO({
    title: t('TITLE'),
    description: t('DESCRIPTION'),
  });
};

export const dynamic = 'force-dynamic';

const Index = async () => {
  const t = await getTranslations();
  try {
    const items = await getItems();
    const userItems = await getUserItems();

    console.log('userItems', userItems);

    return <Client items={items} />;
  } catch (error: any) {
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
