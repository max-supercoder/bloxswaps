import type { Locale } from "@web/src/i18n/utils";

interface LocaleParams {
  params: Promise<{
    locale: Locale;
  }>;
}

export default LocaleParams;
