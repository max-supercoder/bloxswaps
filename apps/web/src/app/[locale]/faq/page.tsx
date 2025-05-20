import generateSEO from '@web/src/utils/seo';
import FAQPage from './client';

export const generateMetadata = async () => {
  return generateSEO({
    title: 'Bloxswaps - Frequently asked questions',
    description: 'Find answers to common questions about our MM2 bot and trading platform.',
  });
};
export default function FAQPageWrapper() {
  return <FAQPage />;
}
