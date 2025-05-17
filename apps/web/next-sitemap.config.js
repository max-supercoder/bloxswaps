/**
 * @type {import('next-sitemap').IConfig}
 * @see https://github.com/iamvishnusankar/next-sitemap#readme
 */

// English-only routes that should not have localized versions in sitemap
const ENGLISH_ONLY_ROUTES = [
  '/admin',
  '/login',
  '/about',
  '/blog',
  '/terms-of-service',
  '/privacy-policy',
  '/refund-policy',
];

// Additional pages to ensure they're included in sitemap
const ADDITIONAL_PAGES = [{ url: '/trade', changefreq: 'hourly', priority: 0.9 }];

module.exports = {
  // Update with your actual URL
  /** Without additional '/' on the end, e.g. https://theodorusclarence.com */
  siteUrl: process.env.NEXT_PUBLIC_SITE_DOMAIN,
  generateRobotsTxt: true,
  robotsTxtOptions: {
    policies: [
      { userAgent: '*', allow: '/' },
      { userAgent: '*', disallow: '/admin/' },
    ],
  },
  outDir: 'public',
  // Define default change frequency and priority
  changefreq: 'daily',
  priority: 0.7,
  transform: async (config, path) => {
    // Exclude admin routes entirely
    if (path.includes('/admin')) {
      return null;
    }

    // Check if this is a localized version of an English-only route
    const localeMatch = path.match(/^\/([a-z]{2})(?:\/|$)/);
    if (localeMatch) {
      const locale = localeMatch[1];
      const pathWithoutLocale = path.replace(`/${locale}`, '');

      // For non-English locales, check if this path should be English-only
      if (locale !== 'en') {
        for (const route of ENGLISH_ONLY_ROUTES) {
          if (pathWithoutLocale === route || pathWithoutLocale.startsWith(`${route}/`)) {
            return null; // Exclude this localized version
          }
        }
      }
      // For English locale, check if it's an English-only route that should be shown without locale
      else if (locale === 'en') {
        for (const route of ENGLISH_ONLY_ROUTES) {
          if (pathWithoutLocale === route || pathWithoutLocale.startsWith(`${route}/`)) {
            // Transform path to remove the 'en' prefix from English-only routes
            path = pathWithoutLocale;
            break;
          }
        }
      }
    }

    // Set different change frequencies based on path patterns
    let changefreq = config.changefreq;
    let priority = config.priority;

    // Blog posts - less frequent changes
    if (path.includes('/blog/')) {
      changefreq = 'weekly';
      priority = 0.6;
    }
    // Trade pages - frequent changes
    else if (path.includes('/trade')) {
      changefreq = 'hourly';
      priority = 0.9;
    }
    // Legal pages - infrequent changes
    else if (
      path.includes('/privacy-policy') ||
      path.includes('/terms-of-service') ||
      path.includes('/refund-policy')
    ) {
      changefreq = 'monthly';
      priority = 0.5;
    }

    return {
      loc: path,
      changefreq,
      priority,
      lastmod: config.autoLastmod ? new Date().toISOString() : undefined,
      alternateRefs: config.alternateRefs ?? [],
    };
  },
  // Add additional pages that might not be detected automatically
  additionalPaths: async (config) => {
    const result = [];

    // Add trade routes for all languages (trade is not English-only)
    for (const locale of ['en', 'de', 'fr', 'es', 'pt', 'ru', 'ar']) {
      for (const page of ADDITIONAL_PAGES) {
        // Only use locale prefix for non-English or non-English-only routes
        const isEnglishOnly = ENGLISH_ONLY_ROUTES.some(
          (route) => page.url === route || page.url.startsWith(`${route}/`)
        );

        const localePrefix = locale === 'en' && isEnglishOnly ? '' : `/${locale}`;

        result.push({
          loc: `${localePrefix}${page.url}`,
          changefreq: page.changefreq,
          priority: page.priority,
          lastmod: new Date().toISOString(),
        });
      }
    }

    return result;
  },
};
