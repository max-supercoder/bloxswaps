import env from "@web/env.mjs";
import JsonLd from "@web/src/components/JsonLd";
import { routing } from "@web/src/i18n/routing";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import generateSEO, {
  generateBreadcrumbListSchema,
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { getAllBlogPosts } from "./_utils";

export async function generateMetadata({
  params,
}: BlogIndexPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_INDEX.METADATA",
  });
  const posts = await getAllBlogPosts(locale, false);
  const latestPost = posts[0];

  const title = t("DEFAULT_TITLE");
  const description = t("DESCRIPTION");
  const url = generateCanonicalUrl("/blog", locale, routing.defaultLocale);

  // Get the OG image from the latest post or fallback
  const ogImage =
    latestPost?.image?.url || `${env.NEXT_PUBLIC_SITE_DOMAIN}/images/og.jpg`;

  const languages = generateHreflangAlternates(
    "/blog",
    routing.locales,
    routing.defaultLocale,
  );

  return {
    ...generateSEO({
      title,
      description,
    }),
    robots: {
      index: true,
      follow: true,
    },
    alternates: {
      canonical: url,
      languages,
    },
    openGraph: {
      title,
      description,
      url,
      siteName: env.NEXT_PUBLIC_SITE_NAME,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: t("OG_IMAGE_ALT"),
        },
      ],
      locale,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
      creator: env.NEXT_PUBLIC_SITE_X,
    },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const revalidate = 86400;

interface BlogIndexPageProps {
  params: Promise<{ locale: Locale }>;
}

export default async function BlogIndexPage({ params }: BlogIndexPageProps) {
  const { locale } = await params;
  const tHeadings = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_INDEX.HEADINGS",
  });
  const tNoPosts = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_INDEX.NO_POSTS",
  });
  const tPostCard = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_INDEX.POST_CARD",
  });
  const tBreadcrumbs = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_INDEX.BREADCRUMBS",
  });

  // Get all posts (static, no preview mode)
  const allPosts = await getAllBlogPosts(locale, false);

  // Sort posts by publication date (newest first)
  const sortedPosts = [...allPosts].sort((a, b) => {
    const dateA = a?.sys?.firstPublishedAt
      ? new Date(a.sys.firstPublishedAt).getTime()
      : 0;
    const dateB = b?.sys?.firstPublishedAt
      ? new Date(b.sys.firstPublishedAt).getTime()
      : 0;
    return dateB - dateA; // Descending order (newest first)
  });

  // Show all posts (no pagination for static generation)
  const featuredPost = sortedPosts.length > 0 ? sortedPosts[0] : null;
  // The rest will be displayed in the grid
  const gridPosts = featuredPost ? sortedPosts.slice(1) : sortedPosts;

  // Generate JSON-LD structured data
  const breadcrumbItems: BreadcrumbItem[] = [
    {
      label: tBreadcrumbs("HOME"),
      href: "/", // Use root-relative paths
    },
    {
      label: tBreadcrumbs("BLOG"),
      href: "/blog", // Use root-relative paths
    },
  ];
  const breadcrumbSchema = generateBreadcrumbListSchema(
    breadcrumbItems,
    locale,
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumbSchema, // Use the generated schema
      {
        "@type": "Blog",
        name: `${env.NEXT_PUBLIC_SITE_NAME} Blog`,
        url: generateCanonicalUrl("/blog", locale, routing.defaultLocale),
        inLanguage: locale,
        isPartOf: {
          "@type": "WebSite",
          name: env.NEXT_PUBLIC_SITE_NAME,
          url: env.NEXT_PUBLIC_SITE_DOMAIN,
        },
        blogPost: sortedPosts.map((post) => ({
          "@type": "BlogPosting",
          headline: post.title,
          datePublished: post.sys.firstPublishedAt,
          image: post.image?.url,
          url: generateCanonicalUrl(
            `/blog/${post.slug}`,
            locale,
            routing.defaultLocale,
          ),
          inLanguage: locale,
          ...(post.author && {
            author: {
              "@type": "Person",
              name: post.author.name,
              image: post.author.profileImage?.url,
            },
          }),
        })),
      },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <div className="min-h-screen py-24 mt-10">
        <div className="container mx-auto px-4 sm:px-6">
          {/* Header section with enhanced visuals */}
          <div className="relative mb-16">
            <div className="absolute inset-0 bg-custom-radial opacity-30 z-0" />
            <div className="relative z-10 max-w-4xl mx-auto text-center">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-center text-white mb-6 leading-tight">
                {tHeadings("MAIN_TITLE_PART_1")}{" "}
                <span className="text-primary-500">
                  {tHeadings("MAIN_TITLE_PART_2")}
                </span>
              </h1>
              <p className="text-lg md:text-xl text-center max-w-3xl mx-auto text-white/70 leading-relaxed">
                {tHeadings("MAIN_SUBTITLE")}
              </p>
            </div>
          </div>

          {allPosts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 bg-blueGrey/5 rounded-xl border border-blueGrey/10">
              <p className="text-xl text-white/70 mb-4">
                {tNoPosts("MESSAGE")}
              </p>
              <p className="text-primary-400">{tNoPosts("CHECK_BACK")}</p>
            </div>
          ) : (
            <div className="flex flex-col space-y-16">
              {/* Featured post (most recent) - only show on first page */}
              {featuredPost && (
                <div className="w-full max-w-6xl mx-auto">
                  <h2 className="text-2xl font-bold text-white mb-8 pb-2 border-b border-blueGrey/20">
                    {tHeadings("LATEST_POST_TITLE_PART_1")}{" "}
                    <span className="text-primary-500">
                      {tHeadings("LATEST_POST_TITLE_PART_2")}
                    </span>
                  </h2>
                  <div className="bg-dark-blue-two rounded-xl overflow-hidden border border-blueGrey/10 hover:border-primary-500/20 transition-all duration-300 shadow-lg hover:shadow-[0_0_20px_rgba(234,56,77,0.15)]">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-0">
                      {/* Featured image */}
                      <div className="relative h-64 md:h-full">
                        {featuredPost.image?.url ? (
                          <Link
                            className="block h-full"
                            href={`/${locale === routing.defaultLocale ? "" : `${locale}/`}blog/${
                              featuredPost.slug
                            }`}
                          >
                            <div className="relative w-full h-full group overflow-hidden">
                              <Image
                                fill
                                alt={
                                  featuredPost.image.title ||
                                  featuredPost.title ||
                                  ""
                                }
                                className="object-contain transition-transform duration-700 group-hover:scale-105"
                                sizes="(max-width: 768px) 100vw, 50vw"
                                src={featuredPost.image.url}
                              />
                              <div className="absolute inset-0 bg-linear-to-t from-black to-transparent opacity-60" />
                            </div>
                          </Link>
                        ) : (
                          <div className="absolute inset-0 bg-dark-blue-two" />
                        )}
                      </div>

                      {/* Content side */}
                      <div className="p-6 md:p-8 flex flex-col">
                        {/* Category badge if available */}
                        {featuredPost.category &&
                          "title" in featuredPost.category &&
                          featuredPost.category.title && (
                            <div className="mb-4">
                              <span className="px-3 py-1 bg-primary-500/20 text-primary-400 text-xs uppercase tracking-wider rounded-full font-medium">
                                {featuredPost.category.title}
                              </span>
                            </div>
                          )}

                        {/* Date and author */}
                        <div className="flex items-center mb-4 text-sm text-white/60">
                          {featuredPost.sys.firstPublishedAt && (
                            <p className="flex items-center mr-4">
                              <svg
                                className="w-4 h-4 mr-2 text-primary-500"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <title>Publication date</title>
                                <path
                                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                />
                              </svg>
                              <time
                                dateTime={String(
                                  featuredPost.sys.firstPublishedAt,
                                )}
                              >
                                {new Date(
                                  featuredPost.sys.firstPublishedAt,
                                ).toLocaleDateString(locale, {
                                  year: "numeric",
                                  month: "long",
                                  day: "numeric",
                                })}
                              </time>
                            </p>
                          )}

                          {featuredPost.author?.name && (
                            <p className="flex items-center">
                              {featuredPost.author.profileImage?.url && (
                                <span className="w-6 h-6 rounded-full overflow-hidden border border-primary-500/30 mr-2 shrink-0">
                                  <Image
                                    alt={featuredPost.author.name}
                                    className="object-cover w-full h-full"
                                    height={24}
                                    src={featuredPost.author.profileImage.url}
                                    width={24}
                                  />
                                </span>
                              )}
                              <span className="text-white/80">
                                {tPostCard("BY_AUTHOR_PREFIX")}
                                {featuredPost.author.name}
                              </span>
                            </p>
                          )}
                        </div>

                        <Link
                          className="block group"
                          href={`/${locale === routing.defaultLocale ? "" : `${locale}/`}blog/${
                            featuredPost.slug
                          }`}
                        >
                          <h3 className="text-2xl md:text-3xl font-bold mb-4 text-white group-hover:text-primary-400 transition-colors duration-300">
                            {featuredPost.title}
                          </h3>

                          {featuredPost.description && (
                            <p className="text-white/70 mb-6 line-clamp-3">
                              {featuredPost.description}
                            </p>
                          )}

                          <div className="mt-auto">
                            <span className="inline-flex items-center text-primary-500 font-medium group-hover:text-primary-400 transition-all duration-300">
                              {tPostCard("READ_ARTICLE")}
                              <svg
                                className="w-4 h-4 ml-2 transition-transform duration-300 group-hover:translate-x-1"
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
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Grid of other posts */}
              {gridPosts.length > 0 && (
                <div className="w-full max-w-6xl mx-auto">
                  <h2 className="text-2xl font-bold text-white mb-8 pb-2 border-b border-blueGrey/20">
                    {tHeadings("MORE_ARTICLES_TITLE_PART_1")}{" "}
                    <span className="text-primary-500">
                      {tHeadings("MORE_ARTICLES_TITLE_PART_2")}
                    </span>
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {gridPosts.map((post) => {
                      // Ensure post and essential fields are present
                      if (!post?.sys?.id || !post.title || !post.slug)
                        return null;

                      return (
                        <Link
                          key={post.sys.id}
                          className="block group"
                          href={`/${locale === routing.defaultLocale ? "" : `${locale}/`}blog/${
                            post.slug
                          }`}
                        >
                          <article className="overflow-hidden rounded-xl transition-all duration-300 group-hover:-translate-y-1 shadow-lg group-hover:shadow-[0_8px_30px_rgba(234,56,77,0.2)]">
                            {/* Image with content overlay */}
                            <div className="relative aspect-square w-full">
                              {post.image?.url ? (
                                <Image
                                  fill
                                  alt={post.image.title || post.title || ""}
                                  className="object-contain transition-transform duration-700 group-hover:scale-105"
                                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                  src={post.image.url}
                                />
                              ) : (
                                <div className="absolute inset-0 bg-dark-blue-two" />
                              )}

                              {/* Gradient overlay */}
                              <div className="absolute inset-0 bg-linear-to-t from-black to-transparent opacity-80" />

                              {/* Content overlay */}
                              <div className="absolute inset-0 flex flex-col justify-end p-6 text-center">
                                {post.sys.firstPublishedAt && (
                                  <p className="text-xs text-primary-400 mb-2 font-medium">
                                    <time
                                      dateTime={String(
                                        post.sys.firstPublishedAt,
                                      )}
                                    >
                                      {new Date(
                                        post.sys.firstPublishedAt,
                                      ).toLocaleDateString(locale, {
                                        year: "numeric",
                                        month: "short",
                                        day: "numeric",
                                      })}
                                    </time>
                                  </p>
                                )}

                                <h2 className="text-lg font-bold mb-3 text-white group-hover:text-primary-400 transition-colors duration-300 leading-tight">
                                  {post.title}
                                </h2>

                                <div className="inline-block mt-2 px-4 py-1.5 rounded-lg bg-primary-500/30 text-white group-hover:bg-primary-500 transition-all duration-300 text-xs font-medium">
                                  {tPostCard("READ_ARTICLE")}
                                </div>
                              </div>
                            </div>
                          </article>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
