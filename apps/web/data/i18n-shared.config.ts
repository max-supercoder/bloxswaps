export const locales = <const>[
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
];
export const defaultLocale = "en";

// Country-based locale codes need an explicit BCP-47 language-region tag for hreflang.
const hreflangByLocale: Record<string, string> = {
  ph: "tl-PH",
  my: "ms-MY",
};

// URLs keep the locale code (/ph, /my); hreflang attributes use the BCP-47 tag.
export const toHreflang = (locale: string) =>
  hreflangByLocale[locale] ?? locale;
