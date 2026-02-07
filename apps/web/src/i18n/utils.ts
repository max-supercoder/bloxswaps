import type { Locale } from "next-intl";
import { routing } from "./routing";

export function isValidLocale(locale: string): locale is Locale {
  return routing.locales.includes(locale);
}
