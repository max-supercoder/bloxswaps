import type { Href } from "@web/data/Navigation";
import env from "@web/env.mjs";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import JsonLd from "@web/src/components/JsonLd";
import { permanentRedirect } from "@web/src/i18n/navigation";
import { routing } from "@web/src/i18n/routing";
import type { Blog } from "@web/src/lib/contentful/__generated/sdk";
import { getContentfulClient } from "@web/src/lib/contentful/contentfulClient";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import { generateBreadcrumbListSchema } from "@web/src/utils/seo";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { getCategory, getCategoryPosts } from "../../_utils";

const POSTS_PER_PAGE = 15;

interface BlogPost extends Blog {
  sys: {
    id: string;
    firstPublishedAt: string;
    environmentId: string;
    spaceId: string;
  };
}

export const revalidate = 86400;
export const dynamicParams = true;

interface CategoryPageProps {
  params: Promise<{ categorySlug: string; locale: Locale }>;
  searchParams: Promise<{ page?: string }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: CategoryPageProps): Promise<Metadata> {
  const { categorySlug, locale } = await params;
  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, parseInt(String(pageParam || "1"), 10));

  const t = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_CATEGORY.METADATA",
  });

  const category = await getCategory(categorySlug, locale, false);

  if (!category) {
    return {
      title: t("CATEGORY_NOT_FOUND_TITLE"),
      description: t("CATEGORY_NOT_FOUND_DESCRIPTION"),
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const title = `${category.title} - ${t("TITLE_SUFFIX")}`;
  const description =
    category.description || `${t("DESCRIPTION_PREFIX")} ${category.title}`;
  const url = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${
    locale === "en" ? "" : `${locale}/`
  }blog/category/${categorySlug}`;

  return {
    title,
    description,
    robots:
      currentPage > 1
        ? { index: false, follow: true }
        : { index: true, follow: true },
    alternates: {
      canonical: url,
    },
    openGraph: {
      title,
      description,
      url,
      siteName: env.NEXT_PUBLIC_SITE_NAME,
      type: "website",
      images: category.featuredImage?.url
        ? [
            {
              url: category.featuredImage.url,
              alt:
                category.featuredImage.title ||
                category.title ||
                "Category image",
              width: 1200,
              height: 630,
            },
          ]
        : [],
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: PageProps<"/[locale]/blog/category/[categorySlug]"> & {
  searchParams: Promise<{ page?: string }>;
}) {
  const { categorySlug, locale } = await params;
  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, parseInt(String(pageParam || "1"), 10));

  if (!hasLocale(routing.locales as readonly Locale[], locale))
    return notFound();

  const tBreadcrumbs = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_CATEGORY.BREADCRUMBS",
  });
  const tHero = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_CATEGORY.HERO",
  });
  const tPostsSection = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_CATEGORY.POSTS_SECTION",
  });
  const tNoPosts = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_CATEGORY.NO_POSTS",
  });
  const tPagination = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_CATEGORY.PAGINATION",
  });

  const category = await getCategory(categorySlug, locale, false);

  if (!category) {
    return permanentRedirect({ href: "/blog", locale });
  }

  const posts = await getCategoryPosts(categorySlug, locale, false);

  if (posts.length === 0) {
    return permanentRedirect({ href: "/blog", locale });
  }

  // Sort posts by publication date (newest first)
  const sortedPosts = [...(posts as BlogPost[])].sort((a, b) => {
    const dateA = a?.sys?.firstPublishedAt
      ? new Date(a.sys.firstPublishedAt).getTime()
      : 0;
    const dateB = b?.sys?.firstPublishedAt
      ? new Date(b.sys.firstPublishedAt).getTime()
      : 0;
    return dateB - dateA;
  });

  const totalPosts = sortedPosts.length;
  const totalPages = Math.max(1, Math.ceil(totalPosts / POSTS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * POSTS_PER_PAGE;
  const pagePosts = sortedPosts.slice(pageStart, pageStart + POSTS_PER_PAGE);

  const localePrefix = locale === routing.defaultLocale ? "" : `${locale}/`;

  const categoryHref = (
    page: number,
  ): { pathname: string; query?: { page: number } } =>
    page === 1
      ? { pathname: `/${localePrefix}blog/category/${categorySlug}` }
      : {
          pathname: `/${localePrefix}blog/category/${categorySlug}`,
          query: { page },
        };

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: tBreadcrumbs("HOME"), href: "/" },
    { label: tBreadcrumbs("BLOG"), href: "/blog" },
    {
      label: category.title || tBreadcrumbs("DEFAULT_CATEGORY_TITLE"),
      href: `/blog/category/${categorySlug}` as Href,
    },
  ];

  const breadcrumbSchema = generateBreadcrumbListSchema(
    breadcrumbItems,
    locale,
  );

  const categoryUrl = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${
    locale === "en" ? "" : `${locale}/`
  }blog/category/${categorySlug}`;

  const collectionPageSchema = {
    "@type": "CollectionPage",
    "@id": categoryUrl,
    name: category.title,
    description: category.description || undefined,
    url: categoryUrl,
    inLanguage: locale,
    isPartOf: {
      "@type": "WebSite",
      name: env.NEXT_PUBLIC_SITE_NAME,
      url: env.NEXT_PUBLIC_SITE_DOMAIN,
    },
    ...(category.featuredImage?.url && {
      image: {
        "@type": "ImageObject",
        url: category.featuredImage.url,
      },
    }),
    hasPart: sortedPosts.filter(Boolean).map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      url: `${env.NEXT_PUBLIC_SITE_DOMAIN}/${
        post.locale === "en" ? "" : `${post.locale}/`
      }blog/${post.slug}`,
      ...(post.sys.firstPublishedAt && {
        datePublished: post.sys.firstPublishedAt,
      }),
    })),
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [breadcrumbSchema, collectionPageSchema],
  };

  return (
    <div className="min-h-screen -mt-24 pt-16 pb-24">
      <JsonLd data={jsonLd} />
      <div className="relative">
        <div className="absolute inset-0 bg-custom-radial opacity-10 pointer-events-none" />

        {/* Hero Section */}
        <div className="relative h-[40vh] min-h-[400px]">
          {category.featuredImage?.url && (
            <Image
              fill
              priority
              alt={
                category.featuredImage.title ||
                category.title ||
                tHero("DEFAULT_CATEGORY_IMAGE_ALT")
              }
              className="object-cover"
              src={category.featuredImage.url}
            />
          )}
          <div className="absolute inset-0 bg-linear-to-b from-dark/80 via-dark/60 to-dark" />
          <div className="absolute inset-0 flex items-center">
            <div className="container mx-auto px-4 sm:px-6 mt-10">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-4">
                {category.title}
              </h1>
              {category.description && (
                <p className="text-xl text-white/80 max-w-3xl">
                  {category.description}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-12 max-w-7xl relative z-10">
          <Breadcrumbs
            items={breadcrumbItems}
            locale={locale}
            renderSchema={false}
          />

          <div className="text-2xl font-bold text-white mb-8 pb-2 border-b border-blueGrey/20 mt-8">
            <span>
              {tPostsSection("TITLE_PREFIX")}{" "}
              <span className="text-primary-500">{category.title}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
            {pagePosts.map((post) => {
              if (!post) return null;
              return (
                <Link
                  key={post.sys.id}
                  className="block group"
                  href={`/${post.locale === "en" ? "" : `${post.locale}/`}blog/${post.slug}`}
                >
                  <article className="h-full flex flex-col overflow-hidden bg-dark-blue-two rounded-xl transition-all duration-300 hover:shadow-[0_0_20px_rgba(234,56,77,0.15)] border border-blueGrey/10 hover:border-primary-500/20 group-hover:-translate-y-1">
                    {post.image?.url && (
                      <div className="relative aspect-square w-full overflow-hidden">
                        <Image
                          fill
                          alt={
                            post.image.title ||
                            post.title ||
                            tPostsSection("DEFAULT_POST_IMAGE_ALT")
                          }
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                          loading="lazy"
                          src={post.image.url}
                        />
                        <div className="absolute inset-0 bg-linear-to-t from-black/60 to-transparent opacity-70" />

                        {/* Category badge */}
                        <div className="absolute top-3 left-3 z-10">
                          <span className="px-2 py-1 bg-primary-500/90 text-white text-xs uppercase tracking-wider rounded-full font-medium">
                            {category.title}
                          </span>
                        </div>
                      </div>
                    )}
                    <div className="grow p-5 flex flex-col">
                      {post.sys.firstPublishedAt && (
                        <p className="text-xs text-primary-400 mb-2 font-medium">
                          <time dateTime={post.sys.firstPublishedAt}>
                            {new Date(
                              post.sys.firstPublishedAt,
                            ).toLocaleDateString(locale, {
                              year: "numeric",
                              month: "long",
                              day: "numeric",
                            })}
                          </time>
                        </p>
                      )}
                      <h3 className="text-lg font-bold mb-3 text-white group-hover:text-primary-400 transition-colors duration-300">
                        {post.title}
                      </h3>
                      {post.description && (
                        <p className="text-sm text-white/60 mb-4 line-clamp-2">
                          {post.description}
                        </p>
                      )}
                      <div className="mt-auto pt-3">
                        <span className="text-primary-500 font-medium group-hover:text-primary-400 transition-all duration-300 flex items-center text-sm">
                          {tPostsSection("READ_ARTICLE_LINK")}
                          <svg
                            className="w-3.5 h-3.5 ml-2 transition-transform duration-300 group-hover:translate-x-1"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <title>Read article arrow</title>
                            <path
                              d="M14 5l7 7m0 0l-7 7m7-7H3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                            />
                          </svg>
                        </span>
                      </div>
                    </div>
                  </article>
                </Link>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 pt-12">
              {safePage > 1 ? (
                <Link
                  href={categoryHref(safePage - 1)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-dark-blue-two border border-blueGrey/20 text-white hover:border-primary-500/40 hover:text-primary-400 transition-all duration-200 text-sm font-medium"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <title>Previous page</title>
                    <path
                      d="M10 19l-7-7m0 0l7-7m-7 7h18"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                    />
                  </svg>
                  {tPagination("PREVIOUS")}
                </Link>
              ) : (
                <span className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-dark-blue-two border border-blueGrey/10 text-white/30 text-sm font-medium cursor-not-allowed">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <title>Previous page disabled</title>
                    <path
                      d="M10 19l-7-7m0 0l7-7m-7 7h18"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                    />
                  </svg>
                  {tPagination("PREVIOUS")}
                </span>
              )}

              <span className="text-white/50 text-sm">
                {safePage} / {totalPages}
              </span>

              {safePage < totalPages ? (
                <Link
                  href={categoryHref(safePage + 1)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-dark-blue-two border border-blueGrey/20 text-white hover:border-primary-500/40 hover:text-primary-400 transition-all duration-200 text-sm font-medium"
                >
                  {tPagination("NEXT")}
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <title>Next page</title>
                    <path
                      d="M14 5l7 7m0 0l-7 7m7-7H3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                    />
                  </svg>
                </Link>
              ) : (
                <span className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-dark-blue-two border border-blueGrey/10 text-white/30 text-sm font-medium cursor-not-allowed">
                  {tPagination("NEXT")}
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <title>Next page disabled</title>
                    <path
                      d="M14 5l7 7m0 0l-7 7m7-7H3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                    />
                  </svg>
                </span>
              )}
            </div>
          )}

          {posts.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 bg-blueGrey/5 rounded-xl border border-blueGrey/10">
              <p className="text-xl text-white/70 mb-4">
                {tNoPosts("MESSAGE")}
              </p>
              <Link
                className="text-primary-400 hover:text-primary-300 transition-colors flex items-center"
                href={`/${locale === "en" ? "" : `${locale}/`}blog`}
              >
                <svg
                  className="w-4 h-4 mr-2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <title>Back to blog arrow</title>
                  <path
                    d="M10 19l-7-7m0 0l7-7m-7 7h18"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                  />
                </svg>
                {tNoPosts("BACK_TO_BLOG_LINK")}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export async function generateStaticParams() {
  try {
    const client = getContentfulClient({ preview: false });
    const result = await client.GetCategoryCollection({
      limit: 100,
      preview: false,
      locale: "en",
    });
    const slugs = (result.categoryCollection?.items ?? [])
      .filter((c): c is NonNullable<typeof c> => !!c?.slug)
      .map((c) => c.slug!);
    return routing.locales.flatMap((locale) =>
      slugs.map((categorySlug) => ({ locale, categorySlug })),
    );
  } catch {
    return [];
  }
}
