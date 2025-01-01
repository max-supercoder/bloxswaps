import { useTranslations } from 'next-intl';

function MM2Place() {
  const t = useTranslations();

  return (
    <section className="my-8 lg:mt-20 layout max-w-[1400px] p-4 mx-auto font-rubik">
      <p className="text-white/80 text-lg min-[912px]:text-xl font-medium mt-4 max-md:text-center font-sans z-50">
        {t('PAGES.MM2_PLACE.TITLE')}
      </p>

      <p className="text-white/80 text-lg min-[912px]:text-xl font-medium mt-4 max-md:text-center font-sans z-50">
        {t('PAGES.MM2_PLACE.CONTENT1')}

        <br />

        {t('PAGES.MM2_PLACE.CONTENT2')}
      </p>

      <div className="mt-4 p-4 px-6 bg-white/5 rounded-lg border-1 border-white/5">
        <p className="text-red-500 text-lg mb-1 min-[912px]:text-xl font-medium max-md:text-center font-sans z-50">
          {t('PAGES.MM2_PLACE.HOW_TO_GET_GODLYS')}
        </p>

        <ol type="1">
          <li className="mb-1">
            <b>{t('PAGES.MM2_PLACE.HOW_TO_HEADING1')}</b>: {t('PAGES.MM2_PLACE.HOW_TO_CONTENT1')}
          </li>

          <li className="mb-1">
            <b>{t('PAGES.MM2_PLACE.HOW_TO_HEADING2')}</b>: {t('PAGES.MM2_PLACE.HOW_TO_CONTENT2')}
          </li>

          <li className="mb-1">
            <b>{t('PAGES.MM2_PLACE.HOW_TO_HEADING3')}</b>: {t('PAGES.MM2_PLACE.HOW_TO_CONTENT3')}
          </li>

          <li className="mb-1">
            <b>{t('PAGES.MM2_PLACE.HOW_TO_HEADING4')}</b>: {t('PAGES.MM2_PLACE.HOW_TO_CONTENT4')}
          </li>

          <li>
            <b>{t('PAGES.MM2_PLACE.HOW_TO_HEADING5')}</b>: {t('PAGES.MM2_PLACE.HOW_TO_CONTENT5')}
          </li>
        </ol>
      </div>
    </section>
  );
}

export default MM2Place;
