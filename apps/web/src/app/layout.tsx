import { ContentLayout, RootLayoutShell } from '@web/src/components/layout/RootLayoutShared';
import '@web/src/styles/globals.css';
import { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';

export const metadata: Metadata = {
  title: 'BloxSwaps',
  description: 'A decentralized exchange platform',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Get messages for the default locale (English)
  const messages = await getMessages({ locale: 'en' });

  return (
    <RootLayoutShell dir="ltr">
      <NextIntlClientProvider locale="en" messages={messages}>
        <ContentLayout>{children}</ContentLayout>
      </NextIntlClientProvider>
    </RootLayoutShell>
  );
}
