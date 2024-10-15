import FeatureItemCard from '@web/src/components/features/FeatureItemCard';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';


const Features = () => {
  const t = useTranslations();

  return (
    <section className='my-8 lg:mt-20 layout max-w-[1400px] p-4 mx-auto font-display'>
      <motion.div
        // viewport={{ once: true }}
        // initial={{
        //     y: 50
        // }}
        // whileInView={{
        //     y: 0
        // }}
        className='text-center text-red-500 text-4xl md:text-5xl font-semibold font-display'
      >
        {t('PAGES.LOOK_OUT.TITLE')}

      </motion.div>
      <p
        className='text-center mt-3 text-white/80 text-xl font-semibold font-display'
      >
        {t('PAGES.LOOK_OUT.DESCRIPTION')}
      </p>
      <div className='mt-5 md:mt-8 grid grid-cols-1 md:grid-cols-3 gap-5'>
        <FeatureItemCard
          index={1}
          title={t('PAGES.LOOK_OUT.CONTENT_HEADING1')}
          body={t('PAGES.LOOK_OUT.CONTENT_DESCRIPTION1')}


        />
        <FeatureItemCard
          index={2}
          title={t('PAGES.LOOK_OUT.CONTENT_HEADING2')}
          body={t('PAGES.LOOK_OUT.CONTENT_DESCRIPTION2')}


        />
        <FeatureItemCard
          index={3}
          title={t('PAGES.LOOK_OUT.CONTENT_HEADING3')}
          body={t('PAGES.LOOK_OUT.CONTENT_DESCRIPTION1')}

        />
      </div>
      <p
        className='mt-5 text-center text-white/80 text-xl font-semibold font-display'
      >
        {t('PAGES.LOOK_OUT.BLOXSWAPS')}
      </p>
    </section>
  );
};

export default Features;
