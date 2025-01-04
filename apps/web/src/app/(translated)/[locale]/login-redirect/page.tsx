'use client';

import { useRouter } from '@web/navigation';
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

  // Set initial token
  useEffect(() => {
    setCookie('bloxswaps', JSON.stringify({ accessToken: searchParams.at }));
    setIsTokenSet(true);
  }, [searchParams.at]);

  // Debug cookie
  useEffect(() => {
    const cookie = getCookie('bloxswaps');
    if (cookie) {
      try {
        const parsed = JSON.parse(cookie.toString());
        console.log('Parsed cookie:', parsed);
      } catch (e) {
        console.error('Error parsing cookie:', e);
      }
    }
  }, [isTokenSet]);

  // Use the query at component level, but only after token is set
  const { data: user, error } = trpc.user.getCurrentUser.useQuery(undefined, {
    retry: false,
    enabled: isTokenSet, // Only run query after token is set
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
          <p className="text-xl text-gray-400">FETCHING ACCOUNT</p>
          {error && <p className="text-red-500 mt-4">{error.message}</p>}
        </div>
      </div>
    </section>
  );
}
