// Small client-safe locale copy for the sidebar UI. Kept local so the client
// bundle never pulls in the server-only translation code from
// @bloxswaps/contentful. The web app and the package keep their own copies.
export const defaultLocale = "en";

const hreflangByLocale: Record<string, string> = {
  ph: "tl",
  my: "ms",
};

// URLs keep the locale code (/ph, /my); hreflang attributes use the language code.
export const toHreflang = (locale: string) =>
  hreflangByLocale[locale] ?? locale;
