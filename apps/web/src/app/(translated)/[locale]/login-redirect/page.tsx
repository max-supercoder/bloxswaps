'use client';

import { useRouter } from '@web/src/i18n/routing';
import { trpc } from '@web/src/lib/trpc';
import renderErrors from '@web/src/utls/toast/renderError';
import { getCookie, setCookie } from 'cookies-next';
import { useEffect, useState } from 'react';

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
  const [isTokenSet, setIsTokenSet] = useState(false);
  useEffect(() => {
    console.log('Search params:', searchParams);
    if (!searchParams.at) {
      console.error('No access token provided');
      return;
    }

    let mounted = true;
    const setToken = async () => {
      console.log('Setting token:', searchParams.at);
      setCookie('bloxswaps', JSON.stringify({ accessToken: searchParams.at }));

      // Wait for cookie to be set
      await new Promise((resolve) => setTimeout(resolve, 200));

      const cookie = getCookie('bloxswaps');
      console.log('Cookie after set:', cookie);

      if (!mounted) return false;

      if (cookie) {
        try {
          const parsed = JSON.parse(cookie.toString());
          console.log('Parsed cookie:', parsed);
          if (parsed.accessToken === searchParams.at) {
            setIsTokenSet(true);
            return true;
          } else {
            console.error('Token mismatch in cookie');
          }
        } catch (e) {
          console.error('Error parsing cookie:', e);
        }
      } else {
        console.error('Cookie not set after delay');
      }
      return false;
    };

    const retrySetToken = async () => {
      let attempts = 0;
      const maxAttempts = 10;
      const retryDelay = 200;

      while (attempts < maxAttempts && mounted) {
        const success = await setToken();
        if (success) {
          return;
        }
        attempts++;
        console.log(`Token set attempt ${attempts} failed, retrying...`);
        await new Promise((resolve) => setTimeout(resolve, retryDelay));
      }
      console.error('Failed to set token after maximum attempts');
    };

    retrySetToken();

    return () => {
      mounted = false;
    };
  }, [searchParams]);

  // Use the query at component level, but only after token is set
  const {
    data: user,
    error,
    isLoading,
  } = trpc.user.getCurrentUser.useQuery(undefined, {
    retry: 3,
    retryDelay: 1000,
    enabled: isTokenSet,
    onSuccess: (userData) => {
      console.log('Query succeeded with user data:', userData);
      // Update cookie with user data
      setCookie(
        'bloxswaps',
        JSON.stringify({
          accessToken: searchParams.at,
          user: userData,
        })
      );
      router.push('/trade');
    },
    onError: (err) => {
      console.error('Query failed:', err);
      renderErrors('Error handling user login', err.message);
    },
  });

  return (
    <section className="relative px-5 h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-full flex items-center justify-center">
        <div className="max-w-3xl mx-auto text-center pb-12 md:pb-20">
          <h1 className="h1 mb-4 text-[52px] font-extrabold text-neutral-text">PLEASE WAIT</h1>
          <p className="text-xl text-gray-400">
            {isLoading ? 'FETCHING ACCOUNT' : isTokenSet ? 'AUTHENTICATING...' : 'SETTING UP...'}
          </p>
          {error && <p className="text-red-500 mt-4">{error.message}</p>}
        </div>
      </div>
    </section>
  );
}
