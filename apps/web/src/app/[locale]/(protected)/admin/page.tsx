import { getSession } from '@web/src/app/actions';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import AdminClient from './client';

// Force dynamic rendering for this page
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'BloxSwaps Admin Panel',
  description: 'BloxSwaps Admin Panel',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  try {
    const session = await getSession();

    if (!session.user || !session.user.roles.includes('ADMIN')) {
      redirect('/not-found');
    }
  } catch (_error) {
    redirect('/not-found');
  }

  return (
    <div className="min-h-screen bg-[#06080D]">
      <AdminClient />
    </div>
  );
}
