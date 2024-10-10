'use client';

import { Button } from '@nextui-org/react';
import { TRPCClientError } from '@trpc/client';
import { createToast, ToastType } from '@web/src/utls/Toast';
import trpc from '@web/src/utls/trpc/trpc';
import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import React from 'react';


const Client = () => {
    const t = useTranslations();
    const { theme, setTheme } = useTheme();

    const handleThemeToggle = () => {
        if (theme === 'dark' || theme === 'system') setTheme('light');
        else setTheme('dark');
    };

    const handleHelloTrpc = async () => {
        try {
            const resp = await trpc.hello.query();
            // eslint-disable-next-line no-console
            console.log(resp);
        } catch (err) {
            if (err instanceof TRPCClientError) {
                const { message } = err;
                createToast({ type: ToastType.ERROR, message });
            }
            // eslint-disable-next-line no-console
            console.log(err);
        }
    };

    return (
        <section>
            <div className='layout relative flex min-h-screen flex-col items-center justify-center py-12 text-center'>
                <h1>{t('PAGES.SEO.DEFAULT.TITLE')}</h1>
                {/* <Logo /> */}
                <h1 className='mt-4'>
                    Next.js + Tailwind CSS + TypeScript Starter
                </h1>
                <p className='mt-2 text-sm '>
                    A starter for Next.js, Tailwind CSS, and TypeScript with
                    Absolute Import, Seo, Link component, pre-configured with
                    Husky{' '}
                </p>
                <Button className='mt-2' onClick={handleThemeToggle}>
                    Toggle theme
                </Button>
                <Button className='mt-2' onClick={handleHelloTrpc}>
                    Hello tRPC
                </Button>
            </div>
        </section>
    );
};

export default Client;
