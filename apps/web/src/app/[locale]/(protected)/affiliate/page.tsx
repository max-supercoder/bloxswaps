import Client from '@web/src/app/[locale]/(protected)/affiliate/client';
import { redirect } from '@web/src/i18n/navigation';
import type { Locale } from '@web/src/i18n/request';
import generateSEO from '@web/src/utils/seo';
import { isAxiosError } from 'axios';
import { getTranslations } from 'next-intl/server';
import { unauthorized } from 'next/navigation';
import { getSession, getUserAffiliateCode } from '../../../actions';
import ErrorPage from '../../error';

export const generateMetadata = async () => {
  const t = await getTranslations('AFFILIATE');

  return generateSEO({
    title: t('META.TITLE'),
    description: t('META.DESCRIPTION'),
    keywords: t('META.KEYWORDS').split(','),
    robots: {
      index: false,
      follow: false,
    },
  });
};

interface PageProps {
  params: Promise<{ locale: Locale }>;
}

const Index = async ({ params }: PageProps) => {
  const { locale } = await params;
  try {
    const session = await getSession();
    if (!session?.user) {
      return unauthorized();
    }
  } catch (error) {
    if (isAxiosError(error)) {
      if (error.response?.status === 403) {
        return unauthorized();
      }
      return <ErrorPage error={error} reset={() => redirect({ href: '/', locale })} />;
    }
    throw error;
  }

  try {
    const affiliateCode = await getUserAffiliateCode();

    return <Client affiliateCode={affiliateCode || ''} />;
  } catch (error) {
    if (isAxiosError(error)) {
      return <ErrorPage error={error} reset={() => redirect({ href: '/', locale })} />;
    }
    // For new users without affiliate codes, just render with empty string
    return <Client affiliateCode="" />;
  }
};

export default Index;
