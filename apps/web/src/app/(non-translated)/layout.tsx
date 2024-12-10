import generateSEO from '@web/src/utls/seo';
import { Metadata } from 'next';
import {
    getMessages,
    getTranslations,
    unstable_setRequestLocale,
} from 'next-intl/server';
import { ReactNode } from 'react';

import '@web/src/styles/globals.css';
import 'tippy.js/dist/tippy.css';

import ClientComponent from './layoutClient';
import { Rubik } from 'next/font/google'
import clsx from 'clsx';
interface Props {
    children?: ReactNode;
}

const rubik = Rubik({
    subsets: ['latin'],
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
        <html lang='en' className={clsx(rubik.className, 'font-sans')}>
            <ClientComponent messages={messages}>{children}</ClientComponent>
        </html>
    );
}
