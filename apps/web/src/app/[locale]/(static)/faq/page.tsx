import env from '@web/env.mjs';
import type { Messages } from '@web/src/@types/i18n';
import type { Locale } from '@web/src/i18n/request';
import generateSEO from '@web/src/utils/seo';
import { getMessages, getTranslations } from 'next-intl/server';
import FAQPageClient from './client'; // Renamed import for clarity

// Helper function to strip HTML tags for plain text answers in schema
const stripHtml = (html: string) => {
  // For server-side, DOMParser is not available directly, so a regex-based approach is more reliable here.
  // This is a simplified version; for complex HTML, a more robust library might be needed.
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim();
};

interface FAQQuestionSchema {
  '@type': 'Question';
  name: string;
  acceptedAnswer: {
    '@type': 'Answer';
    text: string;
  };
}

const generateFaqSchema = async (locale: Locale) => {
  const t = await getTranslations({ locale, namespace: 'PAGES.FAQ.QUESTIONS' });
  const messages = await getMessages({ locale }); // Get all messages for the locale
  const faqMessages = messages.PAGES?.FAQ.QUESTIONS as Record<string, string> | undefined; // Access the FAQ namespace

  const mainEntity: FAQQuestionSchema[] = [];

  if (!faqMessages) {
    console.warn(`FAQ schema: PAGES.FAQ namespace not found in messages for locale ${locale}.`);
    return null;
  }

  for (let i = 1; ; i++) {
    const questionKey = `Q${i}`;
    const answerKey = `A${i}`;

    if (Object.hasOwn(faqMessages, questionKey) && Object.hasOwn(faqMessages, answerKey)) {
      const question = t(questionKey as keyof Messages['PAGES']['FAQ']['QUESTIONS']);
      const rawAnswer = t.raw(answerKey as keyof Messages['PAGES']['FAQ']['QUESTIONS']);

      mainEntity.push({
        '@type': 'Question',
        name: question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: stripHtml(rawAnswer),
        },
      });
    } else {
      // If either key is missing, we assume we've reached the end of defined Q&A pairs
      break;
    }
  }

  if (mainEntity.length === 0) {
    return null;
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity,
  };
};

export const generateMetadata = async ({ params }: { params: Promise<{ locale: Locale }> }) => {
  const { locale } = await params;
  // Fetch translations for metadata
  const t = await getTranslations({ locale, namespace: 'PAGES.FAQ' });
  const faqSchema = await generateFaqSchema(locale);
  const url = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${locale === 'en' ? '' : `${locale}/`}faq`;

  const baseMetadata = generateSEO({
    title: t('META_TITLE'),
    description: t('META_DESCRIPTION'),
    keywords: t('META_KEYWORDS'),
    alternates: {
      canonical: url,
    },
  });

  if (faqSchema) {
    return {
      ...baseMetadata,
      other: {
        ...baseMetadata.other,
        structuredData: [
          {
            type: 'application/ld+json',
            innerHTML: JSON.stringify(faqSchema),
          },
        ],
      },
    };
  }

  return baseMetadata;
};

export default async function FAQPageWrapper({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const faqSchema = await generateFaqSchema(locale);
  return <FAQPageClient faqSchema={faqSchema} />;
}
