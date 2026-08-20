// Supported locale codes — shared by the web app's routing and the Contentful sidebar app's translation targets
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
  "hi",
  "tr",
  "ko",
  "ja",
  "sv",
  "el",
  "cs",
] as const;

export const defaultLocale = "en";

export type Locale = (typeof locales)[number];

// Country-based locale codes map to their ISO 639-1 language code for hreflang.
export const HREFLANG_BY_LOCALE: Record<string, string> = {
  ph: "tl",
  my: "ms",
};
