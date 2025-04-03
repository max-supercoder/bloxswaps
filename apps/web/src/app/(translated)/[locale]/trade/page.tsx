import Client from '@web/src/app/(translated)/[locale]/trade/client';
import { getInventory, getUserInventory } from '@web/src/app/actions';
import { redirect } from 'next/navigation';

const Index = async () => {
  try {
    const siteInventory = await getInventory();
    const userInventory = await getUserInventory();

    return <Client inventory={siteInventory || []} userInventory={userInventory || []} />;
  } catch (error) {
    console.error('Unexpected error:', error);
    return redirect('/error');
  }
};

export default Index;
