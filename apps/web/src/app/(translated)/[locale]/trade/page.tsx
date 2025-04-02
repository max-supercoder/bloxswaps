import Client from '@web/src/app/(translated)/[locale]/trade/client';
import { InventoryItem } from '@web/src/app/action.types';
import { getInventory } from '@web/src/app/actions';
import { redirect } from 'next/navigation';

const Index = async () => {
  try {
    const { data, error } = await getInventory();

    if (data && data.success) {
      console.log(data);
    }

    if (error) {
      console.error('Error fetching inventory:', error);
    }

    return <Client inventory={(data?.data as InventoryItem[]) || []} />;
  } catch (error) {
    console.error('Unexpected error:', error);
    return redirect('/error');
  }
};

export default Index;
