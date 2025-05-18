import { Locale } from '@web/src/i18n/request';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface LocaleState {
  // The user's preferred locale
  preferredLocale: Locale;
  // English-only routes that should not use the preferred locale
  englishOnlyRoutes: string[];
  // Whether to persist locale preferences
  persistLocalePreference: boolean;

  // Actions
  setPreferredLocale: (locale: Locale) => void;
  getEffectiveLocale: (pathname: string) => Locale;
  isEnglishOnlyRoute: (pathname: string) => boolean;
  togglePersistLocalePreference: () => void;
}

export const useLocaleStore = create<LocaleState>()(
  persist(
    (set, get) => ({
      preferredLocale: 'en' as Locale,
      englishOnlyRoutes: [
        '/admin',
        '/login',
        '/about',
        '/blog',
        '/terms-of-service',
        '/privacy-policy',
        '/refund-policy',
      ],
      persistLocalePreference: true,

      setPreferredLocale: (locale: Locale) => {
        // Update the store state with an immediate state change
        set({ preferredLocale: locale });

        // Also set a cookie for the middleware to read
        // (middleware can't access localStorage directly)
        if (typeof document !== 'undefined') {
          document.cookie = `locale-preference=${locale}; path=/; max-age=31536000; SameSite=Lax`;
        }
      },

      isEnglishOnlyRoute: (pathname: string) => {
        const { englishOnlyRoutes } = get();
        // Normalize the pathname to handle locale prefixes
        const pathnameWithoutLocale = pathname.replace(/^\/[a-z]{2}(?:\/|$)/, '/');

        return englishOnlyRoutes.some(
          (route) =>
            pathnameWithoutLocale === route || pathnameWithoutLocale.startsWith(`${route}/`)
        );
      },

      getEffectiveLocale: (pathname: string) => {
        const { preferredLocale, isEnglishOnlyRoute } = get();

        // If it's an English-only route, return 'en'
        if (isEnglishOnlyRoute(pathname)) {
          return 'en' as Locale;
        }

        // Otherwise, use the preferred locale
        return preferredLocale;
      },

      togglePersistLocalePreference: () =>
        set((state) => ({ persistLocalePreference: !state.persistLocalePreference })),
    }),
    {
      name: 'locale-storage',
      // Only store the preferredLocale and persistLocalePreference
      partialize: (state) => ({
        preferredLocale: state.preferredLocale,
        persistLocalePreference: state.persistLocalePreference,
      }),
    }
  )
);

// Initialize the cookie on client-side when the module is first imported
if (typeof window !== 'undefined') {
  const { preferredLocale } = useLocaleStore.getState();
  document.cookie = `locale-preference=${preferredLocale}; path=/; max-age=31536000; SameSite=Lax`;
}
