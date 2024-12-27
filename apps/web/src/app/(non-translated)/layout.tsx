import TransitionLayout from '@web/src/components/TransitionLayout';
import generateSEO from '@web/src/utls/seo';
import clsx from 'clsx';
import { AnimatePresence } from 'framer-motion';
import { Metadata } from 'next';
import {
    getMessages,
    getTranslations,
    unstable_setRequestLocale,
} from 'next-intl/server';
import { Rubik } from 'next/font/google';
import { ReactNode } from 'react';

import '@web/src/styles/globals.css';
import 'tippy.js/dist/tippy.css';

import ClientComponent from './layoutClient';

interface Props {
    children?: ReactNode;
}

const rubik = Rubik({
    subsets: ['latin'],
    variable: '--font-rubik', // Define a CSS variable for the font
    display: 'swap',
})

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations({ locale: 'en' });
    return generateSEO({
        title: t('PAGES.SEO.DEFAULT.TITLE'),
        description: t('PAGES.SEO.DEFAULT.DESC'),
    });
}

export default async function GlobalLayout({ children }: Props) {
    unstable_setRequestLocale('en');
    const messages = await getMessages();

    return (
        <html lang='en' className={clsx(rubik.variable, 'font-sans')}>
            <ClientComponent messages={messages}>
                <AnimatePresence mode="wait">
                    <TransitionLayout>
                        {children}
                    </TransitionLayout>
                </AnimatePresence>
            </ClientComponent>
        </html>
    );
}
