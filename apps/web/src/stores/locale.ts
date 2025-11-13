import ENGLISH_ONLY_ROUTES from "@web/data/englishOnlyRoutes";
import { Locale } from "@web/src/i18n/request";
import { routing } from "@web/src/i18n/routing";
import { create } from "zustand";
import { persist } from "zustand/middleware";

type Pathname = keyof typeof routing.pathnames;

// State
interface LocaleState {
  // The user's preferred locale
  preferredLocale: Locale;
  // Whether to persist locale preferences
  persistLocalePreference: boolean;
}

export function isPathname(value: string): value is keyof typeof routing.pathnames {
  return value in routing.pathnames;
}

// Actions
interface LocaleActions {
  setPreferredLocale: (locale: Locale) => void;
  getEffectiveLocale: (pathname: Pathname) => Locale;
  isEnglishOnlyRoute: (pathname: Pathname) => boolean;
  togglePersistLocalePreference: () => void;
  switchToLocale: (locale: Locale, pathname: Pathname) => Pathname;
}

export const useLocaleStore = create<LocaleState & LocaleActions>()(
  persist(
    (set, get) => ({
      // Initial State
      preferredLocale: "en" as Locale,
      persistLocalePreference: true,

      // Actions
      setPreferredLocale: (locale: Locale) => {
        // Update the store state with an immediate state change
        set({ preferredLocale: locale });

        // Set the NEXT_LOCALE cookie that next-intl expects
        if (typeof document !== "undefined") {
          // Always set NEXT_LOCALE cookie for next-intl middleware
          document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=31536000; SameSite=Lax`;

          // Also set backup cookie for our custom logic
          if (locale === "en") {
            document.cookie = `locale-preference=; path=/; max-age=0; SameSite=Lax`;
          } else {
            document.cookie = `locale-preference=${locale}; path=/; max-age=31536000; SameSite=Lax`;
          }
        }
      },

      isEnglishOnlyRoute: (pathname: string) => {
        // Normalize the pathname to handle locale prefixes
        const pathnameWithoutLocale = pathname.replace(/^\/[a-z]{2}(?:\/|$)/, "/");

        return ENGLISH_ONLY_ROUTES.some(
          (route) =>
            pathnameWithoutLocale === route || pathnameWithoutLocale.startsWith(`${route}/`),
        );
      },

      getEffectiveLocale: (pathname: Pathname) => {
        const { preferredLocale, isEnglishOnlyRoute } = get();

        // If it's an English-only route, return 'en'
        if (isEnglishOnlyRoute(pathname)) {
          return "en" as Locale;
        }

        // Otherwise, use the preferred locale
        return preferredLocale;
      },

      togglePersistLocalePreference: () =>
        set((state) => ({ persistLocalePreference: !state.persistLocalePreference })),

      // Unified method for switching locales
      switchToLocale: (locale: Locale, pathname: Pathname) => {
        const { setPreferredLocale, isEnglishOnlyRoute } = get();

        // Don't allow switching if on English-only route
        if (isEnglishOnlyRoute(pathname)) {
          return pathname;
        }

        // Update the store state
        setPreferredLocale(locale);

        // For English (default locale), we need special handling
        if (locale === "en") {
          // Get the path without the locale prefix
          const pathWithoutLocale = pathname.replace(/^\/[a-z]{2}(?:\/|$)/, "/");
          // If we're at the root with just the locale, navigate to '/'
          const targetPath = pathWithoutLocale === "/" ? "/" : pathWithoutLocale;

          // Set cookies with proper attributes
          if (typeof document !== "undefined") {
            document.cookie = `NEXT_LOCALE=en; path=/; max-age=31536000; SameSite=Lax`;
            document.cookie = `locale-preference=; path=/; max-age=0; SameSite=Lax`;
          }

          if (isPathname(targetPath)) {
            return targetPath as Pathname;
          }
        }

        // For non-English locales, return the current path (router will handle locale)
        return pathname;
      },
    }),
    {
      name: "locale-storage",
      // Only store the preferredLocale and persistLocalePreference
      partialize: (state) => ({
        preferredLocale: state.preferredLocale,
        persistLocalePreference: state.persistLocalePreference,
      }),
    },
  ),
);

// Add a selector to prevent unnecessary re-renders
export const useLocaleSelector = <T>(selector: (state: LocaleState & LocaleActions) => T) =>
  useLocaleStore(selector);

// Initialize the cookies on client-side when the module is first imported
if (typeof window !== "undefined") {
  const { preferredLocale } = useLocaleStore.getState();
  // Set both cookies for consistency
  document.cookie = `NEXT_LOCALE=${preferredLocale}; path=/; max-age=31536000; SameSite=Lax`;
  if (preferredLocale !== "en") {
    document.cookie = `locale-preference=${preferredLocale}; path=/; max-age=31536000; SameSite=Lax`;
  }
}
