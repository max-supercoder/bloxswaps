import { HREFLANG_BY_LOCALE } from "../constants/i18n";

export const toHreflang = (locale: string) =>
  HREFLANG_BY_LOCALE[locale] ?? locale;
