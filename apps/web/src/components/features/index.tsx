import FeatureItemCard from '@web/src/components/features/FeatureItemCard';
import Delivery from '@web/src/components/icons/svgs/cart.svg';
import Secure from '@web/src/components/icons/svgs/forward.svg';
import Support from '@web/src/components/icons/svgs/swap.svg';
import { motion } from 'framer-motion';
import Image from 'next/image';
import { useTranslations } from 'next-intl';


const Features = ({ game }: { game?: string }) => {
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
        className='text-center text-white/80 text-4xl md:text-5xl font-semibold font-display'
      >
        Reasons to pick BLOXSWAPS
      </motion.div>
      <div className='mt-5 md:mt-8 grid grid-cols-1 md:grid-cols-3 gap-5'>
        <FeatureItemCard
          index={1}
          title={t('PAGES.WHY.INSTANT_TITLE')}
          body={t('PAGES.WHY.INSTANT_DESC')}
          Icon={
            <Image
              src={Delivery}
              height={40}
              width={40}
              className='h-[32px] w-[32px] md:h-[40px] md:w-[40px] rtl:mirror'
              alt={t('PAGES.WHY.INSTANT_TITLE')}
            />
          }
        />
        <FeatureItemCard
          index={2}
          title={t('PAGES.WHY.INVENTORY_TITLE')}
          body={t('PAGES.WHY.INVENTORY_DESC')}
          Icon={
            <Image
              src={Secure}
              height={40}
              width={40}
              className='h-[32px] w-[32px] md:h-[40px] md:w-[40px]'
              alt={t('PAGES.WHY.INVENTORY_TITLE')}
            />
          }
        />
        <FeatureItemCard
          index={2}
          title={t('PAGES.WHY.SECURE_TITLE')}
          body={t('PAGES.WHY.SECURE_DESC')}
          Icon={
            <Image
              src={Support}
              height={40}
              width={40}
              className='h-[32px] w-[32px] md:h-[40px] md:w-[40px]'
              alt={t('PAGES.WHY.SECURE_TITLE')}
            />
          }
        />
      </div>
    </section>
  );
};

export default Features;
