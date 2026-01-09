import type { SessionResponseDto } from '@bloxswaps/dto';
import env from '@web/env.mjs';
import Client from '@web/src/app/[locale]/client';
import { redirect } from '@web/src/i18n/navigation';
import { routing } from '@web/src/i18n/routing';
import { isValidLocale } from '@web/src/i18n/utils';
import generateSEO from '@web/src/utils/seo';
import { isAxiosError } from 'axios';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getSession } from '../actions';

export const generateMetadata = async ({ params }: PageProps<'/[locale]'>): Promise<Metadata> => {
  const t = await getTranslations('PAGES.SEO.DEFAULT');
  const { locale } = await params;
  const currentLocale = locale;

  const siteDomain = env.NEXT_PUBLIC_SITE_DOMAIN || '';

  const getLocalePath = (locale: string) => {
    return locale === 'en' ? '' : `/${locale}`;
  };

  const canonicalUrl = `${siteDomain}${getLocalePath(currentLocale)}`;
  const ogImageUrl = `${siteDomain}/images/og.jpg`;

  const languages = Object.fromEntries(
    routing.locales.map((lang) => [lang, `${siteDomain}${getLocalePath(lang)}`])
  );

  const title = t('TITLE');
  const description = t('DESC');
  const keywords = t('KEYWORDS');

  return generateSEO({
    metadataBase: new URL(siteDomain),
    title,
    description,
    keywords,
    alternates: {
      canonical: canonicalUrl,
      languages,
    },
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: t('SITE_NAME'),
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${title} - ${t('OG_IMAGE_ALT_SUFFIX')}`,
        },
      ],
      type: 'website',
      locale: currentLocale,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
  });
};

const Index = async ({ params }: PageProps<'/[locale]'>) => {
  const { locale } = await params;
  let session: SessionResponseDto | null = null;

  try {
    session = await getSession();
  } catch (error) {
    if (isAxiosError(error)) {
      if (error.response?.status === 403) {
        session = null;
      } else {
        throw error;
      }
    }
  }

  if (session?.user) {
    redirect({
      href: '/trade',
      locale: isValidLocale(locale) ? locale : 'en',
    });
  }

  return <Client />;
};

export default Index;
