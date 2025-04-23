import Client from '@web/src/app/(translated)/[locale]/trade/client';
import { getItems } from '@web/src/app/actions';
import ErrorDisplay from '@web/src/components/ui/common/ErrorDisplay';

export const dynamic = 'force-dynamic';
const Index = async () => {
  try {
    const items = await getItems();

    return <Client items={items} />;
  } catch (error) {
    return (
      <>
        <div className="flex justify-center items-center h-full">{JSON.stringify(error)}</div>
        <ErrorDisplay
          showDetails
          error={error}
          message="We encountered an error while loading trade items. Please try again later."
          returnLink="/"
          returnText="Return to Home"
          title="Trade Loading Error"
        />
      </>
    );
  }
};

export default Index;
