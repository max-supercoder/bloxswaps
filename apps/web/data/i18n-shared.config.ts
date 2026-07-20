export const locales = [
  "en",
  "es",
  "fr",
  "de",
  "pt",
  "ru",
  "pl",
  "ar",
  "ro",
  "ph",
  "my",
  "it",
  "id",
  "nl",
] as const;
export const defaultLocale = "en";

// Country-based locale codes map to their ISO 639-1 language code for hreflang.
const hreflangByLocale: Record<string, string> = {
  ph: "tl",
  my: "ms",
};

// URLs keep the locale code (/ph, /my); hreflang attributes use the language code.
export const toHreflang = (locale: string) =>
  hreflangByLocale[locale] ?? locale;
