import Client from '@web/src/app/[locale]/affiliate/client';
import generateSEO from '@web/src/utils/seo';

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

const Index = async () => {
  return <Client />;
};

export default Index;
