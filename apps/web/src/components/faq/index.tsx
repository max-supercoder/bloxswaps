import Faq from '@web/src/components/faq/FAQ';
import { useTranslations } from 'next-intl';

const FrequentlyQuestions = () => {
  const t = useTranslations();

  return (
    <section
      className="mt-2 max-w-[1400px] px-10 md:px-4 mx-auto font-rubik overflow-hidden"
      id="faq"
    >
      {/* <div className='pb-12 md:pb-20 max-w-[1400px] mx-auto'> */}
      <div className="flex flex-col">
        <main className="md:flex-auto order-1" data-aos="fade-up">
          <div className="mb-2">
            <Faq />
          </div>
        </main>
      </div>
      {/* </div> */}
    </section>
  );
};
export default FrequentlyQuestions;
