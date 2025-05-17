import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { routing } from './routing';

export type Locale = 'en' | 'pt' | 'fr' | 'es' | 'de' | 'ar' | 'ru';

// Preload messages for all locales to improve performance
const messagesCache: Record<string, any> = {};

// Preload translations in the background
async function preloadMessages() {
  for (const locale of routing.locales) {
    if (!messagesCache[locale]) {
      messagesCache[locale] = (await import(`../../messages/${locale}.json`)).default;
    }
  }
}

// Start preloading in the background (will not block execution)
preloadMessages();

export default getRequestConfig(async ({ requestLocale }) => {
  // Typically corresponds to the `[locale]` segment
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  // Use cached messages if available, otherwise load and cache them
  if (!messagesCache[locale]) {
    messagesCache[locale] = (await import(`../../messages/${locale}.json`)).default;
  }

  return {
    locale,
    messages: messagesCache[locale],
  };
});
