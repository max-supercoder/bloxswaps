import { env } from '@web/env.mjs';
import { Metadata } from 'next';

const defaultSEO: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_SITE_DOMAIN ?? 'http://localhost:3000'),
  title: env.NEXT_PUBLIC_SITE_NAME,
  description: env.NEXT_PUBLIC_SITE_DESCRIPTION,
  openGraph: {
    type: 'website',
    url: env.NEXT_PUBLIC_SITE_DOMAIN,
    title: env.NEXT_PUBLIC_SITE_TITLE,
    siteName: env.NEXT_PUBLIC_SITE_NAME,
    description: env.NEXT_PUBLIC_SITE_DESCRIPTION,
    locale: 'en_US',
    images: [
      {
        url: '/images/og.jpg',
        alt: 'bloxswaps Logo',
      },
    ],
  },
  twitter: {
    creator: process.env.NEXT_PUBLIC_SITE_TWITTER,
    site: process.env.NEXT_PUBLIC_SITE_DOMAIN,
    card: 'summary_large_image',
  },
  // themeColor: '#2e40db'
};

export interface BreadcrumbItemSchema {
  label: string;
  href: string;
}

export function generateBreadcrumbListSchema(
  items: BreadcrumbItemSchema[],
  locale: string
): object {
  const siteUrl = env.NEXT_PUBLIC_SITE_DOMAIN
    ? `https://${env.NEXT_PUBLIC_SITE_DOMAIN}`
    : 'http://localhost:3000';

  const localePrefix = locale === 'en' || !locale ? '' : `/${locale}`;

  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => {
      const itemHref = item.href.startsWith('/') ? item.href : `/${item.href}`;

      const path = itemHref === '/' ? localePrefix || '/' : `${localePrefix}${itemHref}`;

      return {
        '@type': 'ListItem',
        position: index + 1,
        name: item.label,
        item: `${siteUrl}${path}`,
      };
    }),
  };
}

export default function generateSEO(props: Metadata = {}): Metadata {
  // console.log(props);
  // Merge the default and provided so that overwriting any mirrored-from fields propagates
  const seo: Metadata = { ...defaultSEO, ...props };
  // Populate
  seo.openGraph = {
    ...seo.openGraph,
    title: seo.title || undefined,
    description: seo.description || undefined,
  };
  seo.twitter = {
    ...seo.twitter,
    site: seo.openGraph?.url?.toString(),
    title: seo.openGraph.title || undefined,
    images: seo.openGraph.images,
    description: seo.openGraph.description,
  };
  if (process.env.NEXT_PUBLIC_API_HOST?.includes('dev')) {
    seo.robots = {
      index: false,
    };
  }

  // Merge the provided back in (again) so that overwriting any mirrored-to fields is retained
  return { ...seo, ...props };
}
