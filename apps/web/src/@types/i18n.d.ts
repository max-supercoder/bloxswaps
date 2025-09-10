import { Locale } from '../i18n/request';

type Messages = typeof import('../i18n/en.json');

declare global {
  // This is for next-intl
  interface IntlMessages extends Messages { }
  
  interface GetRequestConfigParams {
    requestLocale: Promise<Locale>;
  }
}

// Module augmentation for next-intl
declare module 'use-intl' {
  interface AppConfig {
    appLocales: Locale[];
    Locale: Locale;
  }
}

// Module augmentation for next-intl/routing
declare module 'next-intl/routing' {
  interface RoutingConfig {
    locales: Locale[];
    defaultLocale: Locale;
  }
}
