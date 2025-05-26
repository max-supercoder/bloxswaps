import Footer from '@web/src/components/layout/footer';
import Header from '@web/src/components/layout/header';
import '@web/src/styles/globals.css';
import React from 'react';

interface LayoutProps {
  children: React.ReactNode;
}

// Main content layout with header and footer
export interface ContentLayoutProps {
  children: React.ReactNode;
}

export function ContentLayout({ children }: ContentLayoutProps) {
  return (
    <div className="bg-black/90 relative min-h-[calc(100dvh-4rem)] w-full">
      <div className="relative h-full w-full">
        <Header />
        <main className="h-full w-full relative z-10 pt-16">{children}</main>
        <Footer />
      </div>
    </div>
  );
}

// This is a simple Fragment wrapper for locale-specific routes
export function LocalizedContentWrapper({
  children,
}: {
  children: React.ReactNode;
}): React.ReactNode {
  return <>{children}</>;
}
