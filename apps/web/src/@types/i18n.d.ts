import { Locale } from '../i18n/request';

type Messages = typeof import('../i18n/en.json');

declare global {
  // This is for next-intl
  interface IntlMessages extends Messages {}
}

// Module augmentation for next-intl
declare module 'use-intl' {
  interface AppConfig {
    Locale: Locale;
  }
}
