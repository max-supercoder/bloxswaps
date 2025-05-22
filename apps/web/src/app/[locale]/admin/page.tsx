'use server';
import AdminClient from './client';

// Force dynamic rendering for this page
export const dynamic = 'force-dynamic';

export default function AdminPage() {
  return (
    <div className="min-h-screen bg-[#06080D]">
      <AdminClient />
    </div>
  );
}
