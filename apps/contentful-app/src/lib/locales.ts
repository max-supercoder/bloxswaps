// The sidebar app's own locale config. Client-safe (pure data + a pure
// function), so both the client Sidebar and the server translation code import
// it. The web app keeps its own copy in data/i18n-shared.config.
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

export type Locale = (typeof locales)[number];

const hreflangByLocale: Record<string, string> = {
  ph: "tl",
  my: "ms",
};

// URLs keep the locale code (/ph, /my); hreflang attributes use the language code.
export const toHreflang = (locale: string) =>
  hreflangByLocale[locale] ?? locale;
