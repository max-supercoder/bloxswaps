import { UserInventoryResponse } from '@web/src/@types/api.responses';
import Client from '@web/src/app/(translated)/[locale]/trade/client';
import { getInventory, getUserInventory } from '@web/src/app/actions';
const Index = async () => {
  try {
    const siteInventory = await getInventory();
    let userInventory: UserInventoryResponse = [];
    try {
      userInventory = await getUserInventory();
    } catch (error) {
      console.error('Error fetching user inventory:', error);
    }

    return <Client inventory={siteInventory || []} userInventory={userInventory || []} />;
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
