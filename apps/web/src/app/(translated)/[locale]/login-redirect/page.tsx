'use client';

import { useRouter } from '@web/navigation';
import renderErrors from '@web/src/utls/toast/renderError';
import trpc from '@web/src/utls/trpc/trpc';
import { setCookie } from 'cookies-next';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

interface LoginRedirectProps {
    searchParams: {
        at: string;
        rt: string;
        type: string;
        needSetup?: string;
        username?: string;
    };
}

export default function LoginRedirect({ searchParams }: LoginRedirectProps) {
    const router = useRouter();
    const t = useTranslations();

    useEffect(() => {
        const handleUserLogin = async () => {
            //todo: handled need setup account
            // if (searchParams.type === 'roblox' && searchParams?.needSetup === 'true') {
            //     router.replace(`/roblox-email?at=${searchParams.at}&username=${searchParams.username}`);
            //     return;
            // }
            setCookie('bloxswaps', JSON.stringify({ accessToken: searchParams.at, user: {} }));
            try {
                const user = await trpc.user.me.query({});
                setCookie('bloxswaps', { accessToken: searchParams.at, user });
                router.push('/trade');
            } catch (error: any) {
                renderErrors('Error handling user login', error?.message)
            }
        };
        handleUserLogin();
    }, [router, searchParams.at, searchParams?.needSetup, searchParams.type, searchParams.username]);

    return (
        <section className='relative px-5 h-screen'>
            <div className='max-w-6xl mx-auto px-4 sm:px-6 h-full flex items-center justify-center'>
                <div className='max-w-3xl mx-auto text-center pb-12 md:pb-20'>
                    <h1 className='h1 mb-4 text-[52px] font-extrabold text-neutral-text'>PLEASE WAIT</h1>
                    <p className='text-xl text-gray-400'>FETCHING ACCOUNT</p>
                </div>
            </div>
        </section>
    );
}
