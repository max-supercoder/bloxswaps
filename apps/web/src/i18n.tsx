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
      strong: (chunks) => <strong>{chunks}</strong>,
      i: (chunks) => <i>{chunks}</i>,
      em: (chunks) => <em>{chunks}</em>,
      u: (chunks) => <u>{chunks}</u>,
      del: (chunks) => <del>{chunks}</del>,
      mark: (chunks) => <mark>{chunks}</mark>,
      code: (chunks) => <code>{chunks}</code>,
      pre: (chunks) => <pre>{chunks}</pre>,
      sub: (chunks) => <sub>{chunks}</sub>,
      sup: (chunks) => <sup>{chunks}</sup>,
      a: (chunks) => (
        <a
          className="underline text-blue-600 hover:text-blue-800"
          href={chunks as string}
          rel="noopener noreferrer"
          target="_blank"
        >
          {chunks}
        </a>
      ),
      p: (chunks) => <p>{chunks}</p>,
      span: (chunks) => <span>{chunks}</span>,
      h1: (chunks) => <h1>{chunks}</h1>,
      h2: (chunks) => <h2>{chunks}</h2>,
      h3: (chunks) => <h3>{chunks}</h3>,
      h4: (chunks) => <h4>{chunks}</h4>,
      h5: (chunks) => <h5>{chunks}</h5>,
      h6: (chunks) => <h6>{chunks}</h6>,
      small: (chunks) => <small>{chunks}</small>,
      blockquote: (chunks) => <blockquote>{chunks}</blockquote>,
      ul: (chunks) => <ul>{chunks}</ul>,
      ol: (chunks) => <ol>{chunks}</ol>,
      li: (chunks) => <li>{chunks}</li>,
      br: () => <br />,
      hr: () => <hr />,
    },
  };
});
