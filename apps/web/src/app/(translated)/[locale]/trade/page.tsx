import Client from '@web/src/app/(translated)/[locale]/trade/client';
import { getItems } from '@web/src/app/actions';
export const dynamic = 'force-dynamic';
const Index = async () => {
  try {
    const items = await getItems();

    return <Client inventory={items} />;
  } catch (error) {
    return (
      <div>
        Error
        <pre>{JSON.stringify(error, null, 2)}</pre>
      </div>
    );
    // renderToast('Unexpected error', error as string, 'error');
    //return redirect('/error');
  }
};

export default Index;
