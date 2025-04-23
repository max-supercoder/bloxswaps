'use client';

import { HeroUIProvider } from '@heroui/react';
import { hydrate, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactScanInit } from '@web/src/components/core/ReactScanInit';
import { GoogleAnalytics } from 'nextjs-google-analytics';

import LoginModal from '@web/src/components/ui/modals/LoginModal';
import { Locale } from '@web/src/i18n/request';
import { AuthMiddleware } from '@web/src/middleware/auth.middleware';
import { useAuthStore } from '@web/src/stores/auth';
import '@web/src/styles/toast.css';
import { AbstractIntlMessages, NextIntlClientProvider } from 'next-intl';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import 'react-toastify/dist/ReactToastify.css';

export interface ProvidersProps {
  children: React.ReactNode;
  locale: Locale;
  messages: AbstractIntlMessages;
}

const ToastContainer = dynamic(() => import('react-toastify').then((mod) => mod.ToastContainer), {
  ssr: false,
});

const queryClient = new QueryClient();

export default function Providers({ children, locale, messages }: ProvidersProps) {
  const router = useRouter();
  const { isLoginModalOpen, closeLoginModal } = useAuthStore();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();

    window.addEventListener('resize', checkMobile);

    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    hydrate(queryClient, {
      onSuccess: () => {
        console.log('hydrated');
      },
    });
  }, []);

  return (
    <>
      <ReactScanInit />
      <GoogleAnalytics trackPageViews gaMeasurementId="G-XXXX" strategy="lazyOnload" />
      <QueryClientProvider client={queryClient}>
        <NextIntlClientProvider
          locale={locale}
          messages={messages}
          timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}
        >
          <HeroUIProvider navigate={router.push} reducedMotion={isMobile ? 'always' : 'user'}>
            <AuthMiddleware>
              <NextThemesProvider
                disableTransitionOnChange
                enableSystem
                attribute="class"
                defaultTheme="dark"
              >
                {children}
              </NextThemesProvider>
            </AuthMiddleware>
          </HeroUIProvider>
        </NextIntlClientProvider>
      </QueryClientProvider>
      {/* Login Modal */}
      <LoginModal isOpen={isLoginModalOpen} onClose={closeLoginModal} />

      <ToastContainer
        closeOnClick
        draggable
        pauseOnFocusLoss
        pauseOnHover
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop={false}
        position="bottom-right"
        rtl={locale === 'ar'}
        theme="dark"
      />
    </>
  );
}
