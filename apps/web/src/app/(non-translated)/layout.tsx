import TransitionLayout from '@web/src/components/TransitionLayout';
import generateSEO from '@web/src/utils/seo';
import clsx from 'clsx';
import { AnimatePresence } from 'framer-motion';
import { Metadata } from 'next';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { Rubik } from 'next/font/google';

import '@web/src/styles/globals.css';
import 'tippy.js/dist/tippy.css';

import ClientComponent from './layoutClient';

const rubik = Rubik({
  subsets: ['latin'],
  variable: '--font-rubik',
  display: 'swap',
  preload: true,
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: 'en' });
  return generateSEO({
    title: t('PAGES.SEO.DEFAULT.TITLE'),
    description: t('PAGES.SEO.DEFAULT.DESC'),
  });
}

export default async function GlobalLayout({ children }: { children: React.ReactNode }) {
  setRequestLocale('en');
  const messages = await getMessages();

  return (
    <html className={clsx(rubik.variable, 'font-sans')} lang="en">
      <ClientComponent messages={messages}>
        <AnimatePresence mode="wait">
          <TransitionLayout>{children}</TransitionLayout>
        </AnimatePresence>
      </ClientComponent>
    </html>
  );
}
