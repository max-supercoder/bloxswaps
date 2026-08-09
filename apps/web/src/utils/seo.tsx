import { toHreflang } from "@bloxswaps/common";
import type { Href } from "@web/data/Navigation";
import { env } from "@web/env.mts";
import { routing } from "@web/src/i18n/routing";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import type { Locale } from "../i18n/utils";

const defaultSEO: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_SITE_DOMAIN ?? "http://localhost:3000"),
  title: env.NEXT_PUBLIC_SITE_NAME,
  description: env.NEXT_PUBLIC_SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    url: env.NEXT_PUBLIC_SITE_DOMAIN,
    title: env.NEXT_PUBLIC_SITE_TITLE,
    siteName: env.NEXT_PUBLIC_SITE_NAME,
    description: env.NEXT_PUBLIC_SITE_DESCRIPTION,
    locale: "en_US",
    images: [
      {
        url: "/images/og.jpg",
        secureUrl: "/images/og.jpg",
        alt: "bloxswaps Logo",
      },
    ],
  },
  twitter: {
    creator: process.env.NEXT_PUBLIC_SITE_TWITTER,
    site: process.env.NEXT_PUBLIC_SITE_DOMAIN,
    card: "summary_large_image",
  },
  // themeColor: '#2e40db'
};

export function generateOrganizationSchema(): object {
  const siteUrl = env.NEXT_PUBLIC_SITE_DOMAIN ?? "http://localhost:3000";

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: env.NEXT_PUBLIC_SITE_NAME,
    url: siteUrl,
    logo: `${siteUrl}/images/logo.png`,
    email: "support@bloxswaps.com",
  };
}

export interface BreadcrumbItemSchema {
  label: string;
  href: Href;
}

export function generateBreadcrumbListSchema(
  items: BreadcrumbItemSchema[],
  locale: Locale,
): object {
  const locales = routing.locales;
  let siteUrl = "http://localhost:3000";
  if (env.NEXT_PUBLIC_SITE_DOMAIN) {
    siteUrl = env.NEXT_PUBLIC_SITE_DOMAIN.startsWith("http")
      ? env.NEXT_PUBLIC_SITE_DOMAIN
      : `https://${env.NEXT_PUBLIC_SITE_DOMAIN}`;
  }

  const localePrefix =
    (hasLocale(locales, locale) && locale === "en") || !locale
      ? ""
      : `/${locale}`;

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => {
      const itemHref = item.href.toString().startsWith("/")
        ? item.href
        : `/${item.href}`;

      const path =
        itemHref === "/" ? localePrefix || "/" : `${localePrefix}${itemHref}`;

      return {
        "@type": "ListItem",
        position: index + 1,
        name: item.label,
        item: `${siteUrl}${path}`,
      };
    }),
  };
}

export interface FaqQuestionSchema {
  question: string;
  answer: string;
}

export function generateFaqPageSchema(items: FaqQuestionSchema[]): object {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

const pageQuery = (page?: number) => (page && page > 1 ? `?page=${page}` : "");

/**
 * Generate optimized hreflang alternate URLs for internationalization.
 * Includes an x-default entry pointing at the default-locale URL.
 * @param pathname - The current pathname without locale prefix
 * @param locales - Array of supported locales
 * @param defaultLocale - The default locale
 * @param page - Current page of a paginated route, appended as `?page=N`
 * @returns Object with locale keys (plus x-default) and full URLs
 */
export function generateHreflangAlternates(
  pathname: string,
  locales: typeof routing.locales,
  defaultLocale = "en",
  page?: number,
): Record<string, string> {
  const baseUrl = env.NEXT_PUBLIC_SITE_DOMAIN?.startsWith("http")
    ? env.NEXT_PUBLIC_SITE_DOMAIN
    : `https://${env.NEXT_PUBLIC_SITE_DOMAIN || "localhost:3000"}`;

  const cleanBaseUrl = baseUrl.replace(/\/$/, ""); // Remove trailing slash
  const cleanPathname = pathname === "/" ? "" : pathname;

  const alternates: Record<string, string> = {};
  const query = pageQuery(page);

  for (const locale of locales) {
    const localePrefix = locale === defaultLocale ? "" : `/${locale}`;
    alternates[toHreflang(locale)] =
      `${cleanBaseUrl}${localePrefix}${cleanPathname}${query}`;
  }

  alternates["x-default"] = `${cleanBaseUrl}${cleanPathname}${query}`;

  return alternates;
}

/**
 * Generate canonical URL for the current page
 * @param pathname - The current pathname
 * @param locale - The current locale
 * @param defaultLocale - The default locale
 * @param page - Current page of a paginated route, appended as `?page=N` so each
 * paginated variant canonicals to itself
 * @returns Canonical URL string
 */
export function generateCanonicalUrl(
  pathname: string,
  locale: string,
  defaultLocale = "en",
  page?: number,
): string {
  const baseUrl = env.NEXT_PUBLIC_SITE_DOMAIN?.startsWith("http")
    ? env.NEXT_PUBLIC_SITE_DOMAIN
    : `https://${env.NEXT_PUBLIC_SITE_DOMAIN || "localhost:3000"}`;

  const cleanBaseUrl = baseUrl.replace(/\/$/, ""); // Remove trailing slash
  const cleanPathname = pathname === "/" ? "" : pathname;
  const localePrefix = locale === defaultLocale ? "" : `/${locale}`;

  return `${cleanBaseUrl}${localePrefix}${cleanPathname}${pageQuery(page)}`;
}

export default function generateSEO(props: Metadata = {}): Metadata {
  // Merge the default and provided so that overwriting any mirrored-from fields propagates
  const seo: Metadata = { ...defaultSEO, ...props };

  // Mirror the canonical URL into og:url so social URLs match the canonical
  const canonical = seo.alternates?.canonical;
  const canonicalUrl =
    typeof canonical === "string"
      ? canonical
      : canonical instanceof URL
        ? canonical.toString()
        : canonical?.url?.toString();

  // Populate OpenGraph with fallbacks
  seo.openGraph = {
    ...defaultSEO.openGraph,
    ...seo.openGraph,
    url: props.openGraph?.url ?? canonicalUrl ?? defaultSEO.openGraph?.url,
    title: (seo.title || defaultSEO.title || undefined) as string | undefined,
    description: (seo.description || defaultSEO.description || undefined) as
      | string
      | undefined,
  };

  // Populate Twitter with fallbacks
  seo.twitter = {
    ...defaultSEO.twitter,
    ...seo.twitter,
    title: (seo.openGraph?.title || seo.title || undefined) as
      | string
      | undefined,
    description: (seo.openGraph?.description || seo.description || undefined) as
      | string
      | undefined,
    images: seo.openGraph?.images,
  };

  // Disable indexing for development environments
  if (process.env.NEXT_PUBLIC_API_HOST?.includes("dev")) {
    seo.robots = {
      index: false,
      follow: false,
    };
  }

  // Merge the provided back in (again) so that overwriting any mirrored-to fields is retained
  return { ...seo, ...props };
}
