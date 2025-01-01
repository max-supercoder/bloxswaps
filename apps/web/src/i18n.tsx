import { getRequestConfig } from 'next-intl/server';
import { notFound } from 'next/navigation';

export const locales = ['ar', 'de', 'en', 'es', 'fr', 'pt', 'ru'] as const;
export type Locale = (typeof locales)[number];

export default getRequestConfig(async ({ locale }) => {
  if (!locales.includes(locale as any)) notFound();

  return {
    timeZone: 'US/Central',
    messages: (await import(`./i18n/${locale}.json`)).default,
    defaultTranslationValues: {
      b: (chunks) => <b>{chunks}</b>,
      link: (chunks) => (
        <a
          className="underline text-white"
          href={chunks as string}
          rel="noopener noreferrer"
          target="_blank"
        >
          {chunks}
        </a>
      ),
    },
  };
});
