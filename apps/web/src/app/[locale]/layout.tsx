import LocaleParams from '@web/src/@types/locale-params';
import Providers from '@web/src/app/[locale]/providers';
import { LocalizedContentWrapper } from '@web/src/components/layout/RootLayoutShared';
import { Locale } from '@web/src/i18n/request';
import { routing } from '@web/src/i18n/routing';
import generateSEO from '@web/src/utils/seo';
import { Metadata } from 'next';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';

// Keep cache for layout rendering - the page itself will still be dynamic
export const revalidate = 3600;

// Precompute the static params to improve loading time
export function generateStaticParams() {
  return routing.locales.map((locale: Locale) => ({ locale }));
}

// This is used to verify if the locale is supported
function isValidLocale(locale: string): locale is Locale {
  return routing.locales.includes(locale as any);
}

export async function generateMetadata(props: LocaleParams): Promise<Metadata> {
  const params = await props.params;
  const { locale } = params;

  const t = await getTranslations({ locale });
  return generateSEO({
    title: t('PAGES.SEO.DEFAULT.TITLE'),
    description: t('PAGES.SEO.DEFAULT.DESC'),
  });
}

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!isValidLocale(locale)) {
    notFound();
  }

  // Set the locale for requests
  setRequestLocale(locale);

  console.time('getMessages');
  // Get messages for the specified locale
  const messages = await getMessages({ locale });
  console.timeEnd('getMessages');

  try {
    return (
      <Providers locale={locale as Locale} messages={messages}>
        <LocalizedContentWrapper>{children}</LocalizedContentWrapper>
      </Providers>
    );
  } catch (e) {
    return (
      <div>
        <p>Something went wrong: {e?.toString() ?? 'Unknown error'}</p>
      </div>
    );
  }
}
