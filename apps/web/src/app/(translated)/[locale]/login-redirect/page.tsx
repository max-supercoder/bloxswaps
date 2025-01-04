'use client';

import { useRouter } from '@web/navigation';
import { trpc } from '@web/src/lib/trpc';
import renderErrors from '@web/src/utls/toast/renderError';
import { setCookie } from 'cookies-next';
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
  // const t = useTranslations();
  const test = trpc.user.getCurrentUser.useQuery();
  useEffect(() => {
    console.log('useEffect triggered');
    const handleUserLogin = async () => {
      //todo: handled need setup account
      // if (searchParams.type === 'roblox' && searchParams?.needSetup === 'true') {
      //     router.replace(`/roblox-email?at=${searchParams.at}&username=${searchParams.username}`);
      //     return;
      // }
      setCookie('bloxswaps', JSON.stringify({ accessToken: searchParams.at, user: {} }));
      try {
        const { data: user, error, isLoading } = trpc.user.getCurrentUser.useQuery();

        console.log('Query result:', { user, error, isLoading });
        if (error) {
          renderErrors('Error handling user login', error.message);
          return;
        }
        console.log('Starting handleUserLogin');
        console.log('Query result:', { user, error, isLoading });
        setCookie('bloxswaps', { accessToken: searchParams.at, user });
        router.push('/trade');
        console.log('Finished handleUserLogin');
      } catch (error) {
        renderErrors('Error handling user login', (error as Error).message);
      }
    };
    try {
      handleUserLogin();
    } catch (error) {
      console.error('Error in handleUserLogin:', error);
    }
  }, [router, searchParams.at, searchParams?.needSetup, searchParams.type, searchParams.username]);

  return (
    <section className="relative px-5 h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-full flex items-center justify-center">
        <div className="max-w-3xl mx-auto text-center pb-12 md:pb-20">
          <h1 className="h1 mb-4 text-[52px] font-extrabold text-neutral-text">PLEASE WAIT</h1>
          <p className="text-xl text-gray-400">FETCHING ACCOUNT</p>
        </div>
      </div>
    </section>
  );
}
