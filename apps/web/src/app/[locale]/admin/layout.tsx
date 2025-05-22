import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Admin Dashboard',
  description: 'Admin dashboard for BloxSwaps',
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <section className="w-full">{children}</section>;
}
