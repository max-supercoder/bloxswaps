import type { Metadata } from 'next';
import AdminClient from './client';

export const metadata: Metadata = {
  title: 'Admin Dashboard',
  description: 'Admin dashboard for BloxSwaps',
};

// Force dynamic rendering for this page
export const dynamic = 'force-dynamic';

export default function AdminPage() {
  return (
    <div className="min-h-screen bg-[#06080D]">
      <AdminClient />
    </div>
  );
}
