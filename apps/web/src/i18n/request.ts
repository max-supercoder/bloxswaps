import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import type { useMessages as useMessagesType } from "use-intl";
import { routing } from "./routing";
export type Locale = "en" | "pt" | "fr" | "es" | "de" | "pl" | "ru" | "ar";

// Preload messages for all locales to improve performance
const messagesCache: Record<string, ReturnType<typeof useMessagesType>> = {};

// Preload translations in the background
async function preloadMessages() {
  for (const locale of routing.locales) {
    if (!messagesCache[locale]) {
      messagesCache[locale] = (
        await import(`../../messages/${locale}.json`)
      ).default;
    }
  }
}

// Start preloading in the background (will not block execution)
preloadMessages();

// Add a function to explicitly preload a specific locale
export async function preloadLocale(locale: Locale) {
  if (!messagesCache[locale]) {
    messagesCache[locale] = (
      await import(`../../messages/${locale}.json`)
    ).default;
  }
  return messagesCache[locale];
}

export default getRequestConfig(async ({ requestLocale }) => {
  // Typically corresponds to the `[locale]` segment
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales as readonly Locale[], requested)
    ? requested
    : (routing.defaultLocale as Locale);

  // Use cached messages if available, otherwise load and cache them
  if (!messagesCache[locale]) {
    messagesCache[locale] = (
      await import(`../../messages/${locale}.json`)
    ).default;
  }

  return {
    locale,
    messages: messagesCache[locale],
  };
});
