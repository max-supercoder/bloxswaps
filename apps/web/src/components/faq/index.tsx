import FAQ from '@web/src/components/faq/FAQ';
import { useTranslations } from 'next-intl';

const FrequentlyQuestions = () => {
    const t = useTranslations();

    return (
        <section id="faq" className='mt-2 max-w-[1400px] px-10 md:px-4 mx-auto font-rubik overflow-hidden'>

            {/* <div className='pb-12 md:pb-20 max-w-[1400px] mx-auto'> */}
            <div className='flex flex-col'>
                <main className='md:flex-auto order-1' data-aos='fade-up'>
                    <div className='mb-8'>
                        <h1 className='h2 mb-4 md:mb-1 text-white/80 font-rubik text-[40px] leading-normal font-extrabold'>{t('FAQ.TITLE')}</h1>
                        <FAQ />
                    </div>
                </main>
            </div>
            {/* </div> */}
        </section>

    );
};
export default FrequentlyQuestions;
