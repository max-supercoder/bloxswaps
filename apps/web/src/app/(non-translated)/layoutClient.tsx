'use client';

import Providers from '@web/src/app/(non-translated)/providers';
import Analytics from '@web/src/components/analytics';
import Header from '@web/src/components/header';
import { AbstractIntlMessages } from 'next-intl';
import { ReactNode } from 'react';
import { SWRConfig } from 'swr';

interface Props {
    messages: AbstractIntlMessages;
    children: ReactNode;
}

export default function RootLayout({ children, messages }: Props) {
    return (
        <SWRConfig value={{ errorRetryCount: 3 }}>
            <head>
                <Analytics />
                <meta charSet='utf-8' />
                <meta name='viewport' content='width=device-width' />
                <link
                    rel='apple-touch-icon'
                    sizes='180x180'
                    href='/favicon/apple-touch-icon.png'
                />
                <link
                    rel='icon'
                    type='image/png'
                    sizes='32x32'
                    href='/favicon/favicon-32x32.png'
                />
                <link
                    rel='icon'
                    type='image/png'
                    sizes='16x16'
                    href='/favicon/favicon-16x16.png'
                />
                <meta name='msapplication-TileColor' content='#ff4232' />
                <meta name='theme-color' content='#ff4232' />
            </head>
            <body dir='ltr'>
                <Providers locale='en' messages={messages}>
                    <Header />
                    <div>{children}</div>
                    <div className='absolute inset-0 h-screen w-full pointer-events-none overflow-auto no-scrollbar'>
                        <div
                            id='portal-root'
                            className='absolute inset-0 h-fit w-fit'
                        ></div>
                    </div>
                </Providers>
            </body>
        </SWRConfig>
    );
}
