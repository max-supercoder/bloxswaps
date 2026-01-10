import type { Locale } from "@web/src/i18n/request";

interface LocaleParams {
  params: Promise<{
    locale: Locale;
  }>;
}

export default LocaleParams;
