import Client from '@web/src/app/[locale]/affiliate/client';
import generateSEO from '@web/src/utils/seo';
import { isAxiosError } from 'axios';
import { redirect } from 'next/navigation';
import { getSession, getUserAffiliateCode } from '../../actions';

export const generateMetadata = async () => {
  return generateSEO({
    title: 'Affiliate',
    description: 'Affiliate',
    robots: {
      index: false,
      follow: false,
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
