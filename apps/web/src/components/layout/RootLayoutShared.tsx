import { cn } from '@heroui/theme';
import Footer from '@web/src/components/layout/footer';
import Header from '@web/src/components/layout/header';
import '@web/src/styles/globals.css';
import { Rubik } from 'next/font/google';
import Head from 'next/head';
import React from 'react';

const rubik = Rubik({
  subsets: ['latin'],
  variable: '--font-rubik',
  display: 'swap',
  preload: true,
});

interface LayoutProps {
  children: React.ReactNode;
  dir?: 'ltr' | 'rtl';
}

// This is used for the outer shell (html, head, body) in root layouts only
export function RootLayoutShell({ children, dir = 'ltr' }: LayoutProps) {
  return (
    <html
      suppressHydrationWarning
      className={cn(rubik.variable, 'font-sans', 'dark', 'subpixel-antialiased')}
      lang={dir === 'rtl' ? 'ar' : 'en'}
    >
      <Head>
        <meta charSet="utf-8" />
        <meta content="width=device-width" name="viewport" />
        <link href="/apple-touch-icon.png" rel="apple-touch-icon" sizes="180x180" />
        <link href="/favicon-32x32.png" rel="icon" sizes="32x32" type="image/png" />
        <link href="/favicon-16x16.png" rel="icon" sizes="16x16" type="image/png" />
        <link href="/favicon.ico" rel="icon" type="image/x-icon" />
        <meta content="#000000" name="msapplication-TileColor" />
        <meta content="#000000" name="theme-color" />
      </Head>
      <body dir={dir}>
        {children}
        <div className="absolute inset-0 h-screen w-full pointer-events-none overflow-auto no-scrollbar">
          <div className="absolute inset-0 h-fit w-fit" id="portal-root" />
        </div>
      </body>
    </html>
  );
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
