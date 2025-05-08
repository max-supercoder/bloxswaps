'use client';

import Providers from '@web/src/app/(non-translated)/providers';
import Footer from '@web/src/components/layout/footer';
import Header from '@web/src/components/layout/header';
import { AbstractIntlMessages } from 'next-intl';
import { GoogleAnalytics } from 'nextjs-google-analytics';
import { SWRConfig } from 'swr';

interface Props {
  messages: AbstractIntlMessages;
  children: any;
}

export default function RootLayout({ children, messages }: Props) {
  return (
    <SWRConfig value={{ errorRetryCount: 3 }}>
      <head>
        <GoogleAnalytics
          trackPageViews
          gaMeasurementId={process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}
          strategy="lazyOnload"
        />
        <meta charSet="utf-8" />
        <meta content="width=device-width" name="viewport" />
        <link href="/favicon/apple-touch-icon.png" rel="apple-touch-icon" sizes="180x180" />
        <link href="/favicon/favicon-32x32.png" rel="icon" sizes="32x32" type="image/png" />
        <link href="/favicon/favicon-16x16.png" rel="icon" sizes="16x16" type="image/png" />
        <meta content="#ff4232" name="msapplication-TileColor" />
        <meta content="#ff4232" name="theme-color" />
      </head>
      <body dir="ltr">
        <Providers locale="en" messages={messages}>
          <Header />
          <main className="h-[calc(100dvh-4rem)] lg:h-full md:min-h-[calc(100dvh-4rem)] w-full relative z-10">
            {children}
          </main>
          <Footer />
          <div className="absolute inset-0 h-screen w-full pointer-events-none overflow-auto no-scrollbar">
            <div className="absolute inset-0 h-fit w-fit" id="portal-root" />
          </div>
        </Providers>
      </body>
    </SWRConfig>
  );
}
