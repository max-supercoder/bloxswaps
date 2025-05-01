import Client from '@web/src/app/(translated)/[locale]/client';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

const Index = async () => {
  const cookieStore = await cookies();
  const authenticated = cookieStore.get('bloxswaps.sid');

  if (authenticated) {
    redirect('/trade');
  }

  return <Client />;
};

export default Index;
