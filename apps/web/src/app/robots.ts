import { env } from '@web/env.mjs';
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  let baseUrl = env.NEXT_PUBLIC_SITE_DOMAIN?.startsWith('http')
    ? env.NEXT_PUBLIC_SITE_DOMAIN
    : `https://${env.NEXT_PUBLIC_SITE_DOMAIN || 'localhost:3000'}`;
  baseUrl = baseUrl.replace(/\/$/, ''); // Remove trailing slash

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin/',
          '/api/',
          '/_next/',
          '/_next/static/',
          '/favicon.ico',
          '/*.css$',
          '/*.js$',
          '/*.map$',
        ],
      },
      // Specific rules for search engine bots
      {
        userAgent: ['Googlebot', 'Bingbot', 'Slurp'],
        allow: '/',
        disallow: [
          '/admin/',
          '/api/',
          '/_next/',
          '/_next/static/',
          '/favicon.ico',
          '/*.css$',
          '/*.js$',
          '/*.map$',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
