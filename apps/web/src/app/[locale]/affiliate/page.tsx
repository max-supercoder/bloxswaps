import Client from '@web/src/app/[locale]/affiliate/client';
import generateSEO from '@web/src/utils/seo';
import { isAxiosError } from 'axios';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { getSession, getUserAffiliateCode } from '../../actions';

export const generateMetadata = async () => {
  const t = await getTranslations('AFFILIATE');

  return generateSEO({
    title: t('META.TITLE'),
    description: t('META.DESCRIPTION'),
    keywords: t('META.KEYWORDS').split(','),
    robots: {
      index: true,
      follow: true,
    },
  });
};

interface PageProps {
  params: Promise<{ locale: string }>;
}

const Index = async ({ params }: PageProps) => {
  const { locale } = await params;
  try {
    const session = await getSession();
    if (!session?.user) {
      redirect(`/${locale === 'en' ? '' : `${locale}/`}not-found`);
    }
  } catch (error) {
    if (isAxiosError(error)) {
      if (error.response?.status === 403) {
        redirect(`/${locale === 'en' ? '' : `${locale}/`}not-found`);
      }
    }
    throw error;
  }

  try {
    const affiliateCode = await getUserAffiliateCode();

    return <Client affiliateCode={affiliateCode?.code || ''} />;
  } catch (error) {
    if (isAxiosError(error)) {
      if (error.response?.status === 403) {
        redirect(`/${locale === 'en' ? '' : `${locale}/`}not-found`);
      }
    }
    // For new users without affiliate codes, just render with empty string
    return <Client affiliateCode="" />;
  }
};

export default Index;
