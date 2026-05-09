import ENGLISH_ONLY_ROUTES from "@web/data/englishOnlyRoutes";
import { routing } from "@web/src/i18n/routing";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Locale } from "../i18n/utils";
import { getLocalStorage } from "./storage";

type Pathname = keyof typeof routing.pathnames;

interface LocaleState {
  preferredLocale: Locale;
  persistLocalePreference: boolean;
}

function setCookie(value: string) {
  // biome-ignore lint/suspicious/noDocumentCookie: next-intl locale switching relies on client-side cookie updates
  document.cookie = value;
}

export function isPathname(
  value: string,
): value is keyof typeof routing.pathnames {
  return value in routing.pathnames;
}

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
      preferredLocale: "en" as Locale,
      persistLocalePreference: true,

      setPreferredLocale: (locale: Locale) => {
        set({ preferredLocale: locale });

        if (typeof document !== "undefined") {
          setCookie(
            `NEXT_LOCALE=${locale}; path=/; max-age=31536000; SameSite=Lax`,
          );

          if (locale === "en") {
            setCookie(`locale-preference=; path=/; max-age=0; SameSite=Lax`);
          } else {
            setCookie(
              `locale-preference=${locale}; path=/; max-age=31536000; SameSite=Lax`,
            );
          }
        }
      },

      isEnglishOnlyRoute: (pathname: string) => {
        const pathnameWithoutLocale = pathname.replace(
          /^\/[a-z]{2}(?:\/|$)/,
          "/",
        );

        return ENGLISH_ONLY_ROUTES.some(
          (route) =>
            pathnameWithoutLocale === route ||
            pathnameWithoutLocale.startsWith(`${route}/`),
        );
      },

      getEffectiveLocale: (pathname: Pathname) => {
        const { preferredLocale, isEnglishOnlyRoute } = get();

        if (isEnglishOnlyRoute(pathname)) {
          return "en" as Locale;
        }

        return preferredLocale;
      },

      togglePersistLocalePreference: () =>
        set((state) => ({
          persistLocalePreference: !state.persistLocalePreference,
        })),

      switchToLocale: (locale: Locale, pathname: Pathname): Pathname => {
        const { setPreferredLocale, isEnglishOnlyRoute } = get();

        if (isEnglishOnlyRoute(pathname)) return pathname;

        setPreferredLocale(locale);

        if (locale === "en") {
          const pathWithoutLocale = pathname.replace(
            /^\/[a-z]{2}(?:\/|$)/,
            "/",
          );
          const targetPath =
            pathWithoutLocale === "/" ? "/" : pathWithoutLocale;

          if (typeof document !== "undefined") {
            setCookie(`NEXT_LOCALE=en; path=/; max-age=31536000; SameSite=Lax`);
            setCookie(`locale-preference=; path=/; max-age=0; SameSite=Lax`);
          }

          if (isPathname(targetPath)) {
            return targetPath;
          }
        }

        return pathname;
      },
    }),
    {
      name: "locale-storage",
      storage: createJSONStorage(getLocalStorage),
      partialize: (state) => ({
        preferredLocale: state.preferredLocale,
        persistLocalePreference: state.persistLocalePreference,
      }),
    },
  ),
);
