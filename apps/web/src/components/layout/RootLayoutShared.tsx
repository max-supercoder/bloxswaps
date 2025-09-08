import Footer from '@web/src/components/layout/footer';
import Header from '@web/src/components/layout/header';
import type { InitialAuthUser } from '@web/src/@types/auth';
import React from 'react';

// Main content layout with header and footer
export interface ContentLayoutProps {
  children: React.ReactNode;
  initialAuthUser?: InitialAuthUser | null;
}

export function ContentLayout({ children, initialAuthUser }: ContentLayoutProps) {
  return (
    <div className="bg-black/90 relative min-h-[calc(100dvh-4rem)] w-full">
      <div className="relative h-full w-full">
        <Header initialUser={initialAuthUser ?? null} />
        <main className="h-full w-full relative z-10 pt-16">{children}</main>
        <Footer />
      </div>
    </div>
  );
}
