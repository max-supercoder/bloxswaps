import { IntlConfig } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { notFound } from 'next/navigation';
import {
  AwaitedReactNode,
  JSXElementConstructor,
  ReactElement,
  ReactNode,
  ReactPortal,
} from 'react';

export const locales = ['ar', 'de', 'en', 'es', 'fr', 'pt', 'ru'] as const;
export type Locale = (typeof locales)[number];

type TranslationChunks =
  | string
  | number
  | bigint
  | boolean
  | ReactElement<any, string | JSXElementConstructor<any>>
  | Iterable<ReactNode>
  | ReactPortal
  | Promise<AwaitedReactNode>
  | null
  | undefined;

type LinkChunks =
  | string
  | number
  | bigint
  | boolean
  | ReactElement<any, string | JSXElementConstructor<any>>
  | Iterable<ReactNode>
  | Promise<AwaitedReactNode>
  | null
  | undefined;

export const defaultTranslationValues = {
  b: (chunks: TranslationChunks) => <b>{chunks}</b>,
  strong: (chunks: TranslationChunks) => <strong>{chunks}</strong>,
  i: (chunks: TranslationChunks) => <i>{chunks}</i>,
  em: (chunks: TranslationChunks) => <em>{chunks}</em>,
  u: (chunks: TranslationChunks) => <u>{chunks}</u>,
  del: (chunks: TranslationChunks) => <del>{chunks}</del>,
  mark: (chunks: TranslationChunks) => <mark>{chunks}</mark>,
  code: (chunks: TranslationChunks) => <code>{chunks}</code>,
  pre: (chunks: TranslationChunks) => <pre>{chunks}</pre>,
  sub: (chunks: TranslationChunks) => <sub>{chunks}</sub>,
  sup: (chunks: TranslationChunks) => <sup>{chunks}</sup>,
  a: (chunks: LinkChunks) => (
    <a
      className="underline text-blue-600 hover:text-blue-800"
      href={chunks as string}
      rel="noopener noreferrer"
      target="_blank"
    >
      {chunks}
    </a>
  ),
  p: (chunks: TranslationChunks) => <p>{chunks}</p>,
  span: (chunks: TranslationChunks) => <span>{chunks}</span>,
  h1: (chunks: TranslationChunks) => <h1>{chunks}</h1>,
  h2: (chunks: TranslationChunks) => <h2>{chunks}</h2>,
  h3: (chunks: TranslationChunks) => <h3>{chunks}</h3>,
  h4: (chunks: TranslationChunks) => <h4>{chunks}</h4>,
  h5: (chunks: TranslationChunks) => <h5>{chunks}</h5>,
  h6: (chunks: TranslationChunks) => <h6>{chunks}</h6>,
  small: (chunks: TranslationChunks) => <small>{chunks}</small>,
  blockquote: (chunks: TranslationChunks) => <blockquote>{chunks}</blockquote>,
  ul: (chunks: TranslationChunks) => <ul>{chunks}</ul>,
  ol: (chunks: TranslationChunks) => <ol>{chunks}</ol>,
  li: (chunks: TranslationChunks) => <li>{chunks}</li>,
  br: () => <br />,
  hr: () => <hr />,
};

export default getRequestConfig(async ({ locale }: { locale: string }): Promise<IntlConfig> => {
  if (!locales.includes(locale as Locale)) {
    notFound();
  }

  return {
    timeZone: 'US/Central',
    messages: (await import(`./i18n/${locale}.json`)).default,
    defaultTranslationValues,
    locale: locale as Locale,
  };
});
