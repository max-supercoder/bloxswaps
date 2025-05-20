import Client from '@web/src/app/[locale]/trade/client';
import { getItems } from '@web/src/app/actions';
import ErrorDisplay from '@web/src/components/ui/common/ErrorDisplay';
import generateSEO from '@web/src/utils/seo';
export const generateMetadata = async () => {
  return generateSEO({
    title: 'Trade bot - Bloxswaps',
    description:
      'Use our bot to trade MM2 items instantly. No queues, no delays. Get fair value, secure trades, and instant delivery any time of day.',
  });
};

export const dynamic = 'force-dynamic';
const Index = async () => {
  try {
    const items = await getItems();

    return <Client items={items} />;
  } catch (error: any) {
    console.error('Error fetching items:', error); // Log the full error server-side

    // Pass only serializable data to the client component
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorDetails =
      process.env.NODE_ENV === 'development' && error instanceof Error ? error.stack : undefined; // Optionally pass stack in dev

    return (
      <ErrorDisplay
        message={
          errorMessage ||
          'We encountered an error while loading trade items. Please try again later.'
        }
        returnLink="/"
        returnText="Return to Home"
        showDetails={!!errorDetails}
        title="Trade Loading Error"
      />
    );
  }
};

export default Index;
