import { notFound } from 'next/navigation';
import { getRequestConfig } from 'next-intl/server';

export const locales = ['en'] as const;
export type Locale = typeof locales[number];

export default getRequestConfig(async ({ locale }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if (!locales.includes(locale as any)) notFound();

    return {
        timeZone: 'US/Central',
        messages: (await import(`./i18n/${locale}.json`)).default,
        defaultTranslationValues: {
            b: (chunks) => <b>{chunks}</b>,
            link: (chunks) => (
                <a
                    href={chunks as string}
                    rel='noopener noreferrer'
                    target='_blank'
                    className='underline text-white'
                >
                    {chunks}
                </a>
            ),
        },
    };
});
