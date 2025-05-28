import env from '@web/env.mjs';
import { routing } from '@web/src/i18n/routing';
import { getContentfulClient } from '@web/src/lib/contentful/contentfulClient';
import generateSEO, { generateBreadcrumbListSchema } from '@web/src/utils/seo';
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import Image from 'next/image';
import Link from 'next/link';

export async function generateMetadata({ params }: BlogIndexPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'PAGES.BLOG_INDEX.METADATA' });
  const posts = await getAllBlogPosts(locale, false);
  const latestPost = posts[0];

  const title = `${t('DEFAULT_TITLE')} - ${locale.toUpperCase()}`;
  const description = `${t('DESCRIPTION_PREFIX')} ${posts
    .slice(0, 3)
    .map((post) => post?.title)
    .join(', ')} ${t('DESCRIPTION_SUFFIX')}`;
  const url = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${locale === 'en' ? '' : `${locale}/`}blog`;

  // Get the OG image from the latest post or fallback
  const ogImage = latestPost?.image?.url || `${env.NEXT_PUBLIC_SITE_DOMAIN}/images/blog-og.jpg`;

  const languages = Object.fromEntries(
    routing.locales.map((lang) => [
      lang,
      `${env.NEXT_PUBLIC_SITE_DOMAIN}/${lang === 'en' ? '' : `${lang}/`}blog`,
    ])
  );

  return {
    ...generateSEO({
      title,
      description,
    }),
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
          alt: t('OG_IMAGE_ALT'),
        },
      ],
      locale,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
      creator: env.NEXT_PUBLIC_SITE_X,
    },
  };
}

export async function generateStaticParams() {
  const staticParams: Array<{ locale: string }> = [];

  for (const locale of routing.locales) {
    const posts = await getAllBlogPosts(locale, false);
    staticParams.push(...posts.map((post) => ({ locale, slug: post.slug })));
  }

  return staticParams;
}

// Revalidate every hour, or longer if content doesn't change often
export const revalidate = 3600;

const POSTS_PER_PAGE = 9; // Showing 9 posts per page (featured + grid)

// This function fetches all blog posts for the list page.
async function getAllBlogPosts(locale: string, preview = false) {
  const client = getContentfulClient({ preview });
  try {
    // Get more posts than we might need for initial load and pagination
    const result = await client.GetBlogPostCollection({
      limit: 100, // Get up to 100 posts to allow client-side pagination
      preview,
      locale,
    });

    // Filter out null/undefined items
    return result.blogCollection?.items?.filter((item) => !!item) || [];
  } catch (error) {
    console.error(`Error fetching blog posts (locale: ${locale}, preview: ${preview}):`, error);
    return []; // Return empty array on error
  }
}

interface BlogIndexPageProps {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ preview?: string; secret?: string; page?: string }>;
}

export default async function BlogIndexPage({ params, searchParams }: BlogIndexPageProps) {
  const { locale } = await params;
  const tHeadings = await getTranslations({ locale, namespace: 'PAGES.BLOG_INDEX.HEADINGS' });
  const tNoPosts = await getTranslations({ locale, namespace: 'PAGES.BLOG_INDEX.NO_POSTS' });
  const tPagination = await getTranslations({ locale, namespace: 'PAGES.BLOG_INDEX.PAGINATION' });
  const tPostCard = await getTranslations({ locale, namespace: 'PAGES.BLOG_INDEX.POST_CARD' });
  const tBreadcrumbs = await getTranslations({ locale, namespace: 'PAGES.BLOG_INDEX.BREADCRUMBS' });
  const tPreview = await getTranslations({ locale, namespace: 'PAGES.BLOG_POST.PREVIEW_MODE' });

  const { preview, secret, page: pageParam } = (await searchParams) || {};
  // Secure preview mode check
  const isPreview =
    preview === 'true' &&
    secret === env.CONTENTFUL_PREVIEW_SECRET &&
    !!env.CONTENTFUL_PREVIEW_SECRET; // Ensure secret is configured

  // Parse page number (default to 1 if invalid)
  const page = pageParam ? parseInt(pageParam, 10) : 1;
  const currentPage = isNaN(page) || page < 1 ? 1 : page;

  // Get all posts
  const allPosts = await getAllBlogPosts(locale, isPreview);

  // Sort posts by publication date (newest first)
  const sortedPosts = [...allPosts].sort((a, b) => {
    const dateA = a?.sys?.firstPublishedAt ? new Date(a.sys.firstPublishedAt).getTime() : 0;
    const dateB = b?.sys?.firstPublishedAt ? new Date(b.sys.firstPublishedAt).getTime() : 0;
    return dateB - dateA; // Descending order (newest first)
  });

  // Calculate pagination values
  const startIndex = (currentPage - 1) * POSTS_PER_PAGE;
  const endIndex = startIndex + POSTS_PER_PAGE;
  const paginatedPosts = sortedPosts.slice(startIndex, endIndex);
  const totalPages = Math.ceil(sortedPosts.length / POSTS_PER_PAGE);

  // The first post will be featured (only on the current page)
  const featuredPost = paginatedPosts.length > 0 ? paginatedPosts[0] : null;
  // The rest will be displayed in the grid
  const gridPosts = featuredPost ? paginatedPosts.slice(1) : paginatedPosts;

  // Generate JSON-LD structured data
  const breadcrumbItems = [
    {
      label: tBreadcrumbs('HOME'),
      href: '/', // Use root-relative paths
    },
    {
      label: tBreadcrumbs('BLOG'),
      href: '/blog', // Use root-relative paths
    },
  ];
  const breadcrumbSchema = generateBreadcrumbListSchema(breadcrumbItems, locale);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbSchema, // Use the generated schema
      {
        '@type': 'Blog',
        name: `Blog - ${locale.toUpperCase()}`,
        url: `${env.NEXT_PUBLIC_SITE_DOMAIN}/${locale}/blog`,
        inLanguage: locale,
        isPartOf: {
          '@type': 'WebSite',
          name: env.NEXT_PUBLIC_SITE_NAME,
          url: env.NEXT_PUBLIC_SITE_DOMAIN,
        },
        blogPost: sortedPosts.map((post) => ({
          '@type': 'BlogPosting',
          headline: post.title,
          datePublished: post.sys.firstPublishedAt,
          image: post.image?.url,
          url: `${env.NEXT_PUBLIC_SITE_DOMAIN}/${locale}/blog/${post.slug}`,
          inLanguage: locale,
          ...(post.author && {
            author: {
              '@type': 'Person',
              name: post.author.name,
              image: post.author.profileImage?.url,
            },
          }),
        })),
      },
    ],
  };

  // Pagination controls
  const renderPagination = () => {
    if (totalPages <= 1) return null;

    return (
      <div className="flex justify-center items-center mt-16 space-x-2">
        {currentPage > 1 && (
          <Link
            className="px-4 py-2 rounded-lg bg-dark-blue-two border border-blueGrey/20 hover:border-primary-500/20 text-white transition-all duration-300 flex items-center"
            href={`/${locale === 'en' ? '' : `${locale}/`}blog?page=${currentPage - 1}`}
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                d="M10 19l-7-7m0 0l7-7m-7 7h18"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
              />
            </svg>
            {tPagination('PREVIOUS')}
          </Link>
        )}

        <div className="flex items-center space-x-1">
          {Array.from({ length: totalPages }).map((_, index) => {
            const pageNumber = index + 1;
            const isActive = pageNumber === currentPage;

            // Only show a window of pages around the current page for better UX
            if (
              pageNumber === 1 ||
              pageNumber === totalPages ||
              (pageNumber >= currentPage - 2 && pageNumber <= currentPage + 2)
            ) {
              return (
                <Link
                  key={pageNumber}
                  className={`w-10 h-10 flex items-center justify-center rounded-lg transition-all duration-300 ${
                    isActive
                      ? 'bg-primary-500 text-white'
                      : 'bg-dark-blue-two border border-blueGrey/20 hover:border-primary-500/20 text-white/80 hover:text-white'
                  }`}
                  href={`/${locale === 'en' ? '' : `${locale}/`}blog?page=${pageNumber}`}
                >
                  {pageNumber}
                </Link>
              );
            }

            // Show ellipsis for skipped pages
            if (
              (pageNumber === currentPage - 3 && currentPage > 4) ||
              (pageNumber === currentPage + 3 && currentPage < totalPages - 3)
            ) {
              return (
                <span
                  key={pageNumber}
                  className="w-10 h-10 flex items-center justify-center text-white/50"
                >
                  ...
                </span>
              );
            }

            return null;
          })}
        </div>

        {currentPage < totalPages && (
          <Link
            className="px-4 py-2 rounded-lg bg-dark-blue-two border border-blueGrey/20 hover:border-primary-500/20 text-white transition-all duration-300 flex items-center"
            href={`/${locale === 'en' ? '' : `${locale}/`}blog?page=${currentPage + 1}`}
          >
            {tPagination('NEXT')}
            <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                d="M14 5l7 7m0 0l-7 7m7-7H3"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
              />
            </svg>
          </Link>
        )}
      </div>
    );
  };

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        type="application/ld+json"
      />
      <div className="min-h-screen bg-dark -mt-16 py-24">
        <div className="container mx-auto px-4 sm:px-6">
          {/* Header section with enhanced visuals */}
          <div className="relative mb-16">
            <div className="absolute inset-0 bg-custom-radial opacity-30 z-0" />
            <div className="relative z-10 max-w-4xl mx-auto text-center">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-center text-white mb-6 leading-tight">
                {tHeadings('MAIN_TITLE_PART_1')}{' '}
                <span className="text-primary-500">{tHeadings('MAIN_TITLE_PART_2')}</span>
              </h1>
              <p className="text-lg md:text-xl text-center max-w-3xl mx-auto text-white/70 leading-relaxed">
                {tHeadings('MAIN_SUBTITLE')}
              </p>
            </div>
          </div>

          {allPosts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 bg-blueGrey/5 rounded-xl border border-blueGrey/10">
              <p className="text-xl text-white/70 mb-4">{tNoPosts('MESSAGE')}</p>
              <p className="text-primary-400">{tNoPosts('CHECK_BACK')}</p>
            </div>
          ) : (
            <div className="flex flex-col space-y-16">
              {/* Featured post (most recent) - only show on first page */}
              {featuredPost && (
                <div className="w-full max-w-6xl mx-auto">
                  <h2 className="text-2xl font-bold text-white mb-8 pb-2 border-b border-blueGrey/20">
                    {tHeadings('LATEST_POST_TITLE_PART_1')}{' '}
                    <span className="text-primary-500">
                      {tHeadings('LATEST_POST_TITLE_PART_2')}
                    </span>
                  </h2>
                  <div className="bg-dark-blue-two rounded-xl overflow-hidden border border-blueGrey/10 hover:border-primary-500/20 transition-all duration-300 shadow-lg hover:shadow-[0_0_20px_rgba(234,56,77,0.15)]">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-0">
                      {/* Featured image */}
                      <div className="relative h-64 md:h-full">
                        {featuredPost.image?.url ? (
                          <Link
                            className="block h-full"
                            href={`/${locale === 'en' ? '' : `${locale}/`}blog/${featuredPost.slug}`}
                          >
                            <div className="relative w-full h-full group overflow-hidden">
                              <Image
                                fill
                                priority
                                alt={featuredPost.image.title || featuredPost.title || ''}
                                className="object-cover transition-transform duration-700 group-hover:scale-105"
                                sizes="(max-width: 768px) 100vw, 50vw"
                                src={featuredPost.image.url}
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black to-transparent opacity-60" />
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
                          'title' in featuredPost.category &&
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
                                <path
                                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                />
                              </svg>
                              <time dateTime={String(featuredPost.sys.firstPublishedAt)}>
                                {new Date(featuredPost.sys.firstPublishedAt).toLocaleDateString(
                                  locale,
                                  {
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric',
                                  }
                                )}
                              </time>
                            </p>
                          )}

                          {featuredPost.author?.name && (
                            <p className="flex items-center">
                              {featuredPost.author.profileImage?.url && (
                                <span className="w-6 h-6 rounded-full overflow-hidden border border-primary-500/30 mr-2 flex-shrink-0">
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
                                {tPostCard('BY_AUTHOR_PREFIX')}
                                {featuredPost.author.name}
                              </span>
                            </p>
                          )}
                        </div>

                        <Link
                          className="block group"
                          href={`/${locale === 'en' ? '' : `${locale}/`}blog/${featuredPost.slug}`}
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
                              {tPostCard('READ_ARTICLE')}
                              <svg
                                className="w-4 h-4 ml-2 transition-transform duration-300 group-hover:translate-x-1"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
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
                    {currentPage === 1 ? (
                      <>
                        {tHeadings('MORE_ARTICLES_TITLE_PART_1')}{' '}
                        <span className="text-primary-500">
                          {tHeadings('MORE_ARTICLES_TITLE_PART_2')}
                        </span>
                      </>
                    ) : (
                      <>
                        {tHeadings('PAGE_ARTICLES_TITLE_PART_1')}{' '}
                        <span className="text-primary-500">{currentPage}</span>{' '}
                        {tHeadings('PAGE_ARTICLES_TITLE_PART_2')}
                      </>
                    )}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {gridPosts.map((post) => {
                      // Ensure post and essential fields are present
                      if (!post?.sys?.id || !post.title || !post.slug) return null;

                      return (
                        <Link
                          key={post.sys.id}
                          className="block group"
                          href={`/${locale === 'en' ? '' : `${locale}/`}blog/${post.slug}`}
                        >
                          <article className="overflow-hidden rounded-xl transition-all duration-300 group-hover:translate-y-[-4px] shadow-lg group-hover:shadow-[0_8px_30px_rgba(234,56,77,0.2)]">
                            {/* Image with content overlay */}
                            <div className="relative aspect-square w-full">
                              {post.image?.url ? (
                                <Image
                                  fill
                                  alt={post.image.title || post.title || ''}
                                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                  src={post.image.url}
                                />
                              ) : (
                                <div className="absolute inset-0 bg-dark-blue-two" />
                              )}

                              {/* Gradient overlay */}
                              <div className="absolute inset-0 bg-gradient-to-t from-black to-transparent opacity-80" />

                              {/* Content overlay */}
                              <div className="absolute inset-0 flex flex-col justify-end p-6 text-center">
                                {post.sys.firstPublishedAt && (
                                  <p className="text-xs text-primary-400 mb-2 font-medium">
                                    <time dateTime={String(post.sys.firstPublishedAt)}>
                                      {new Date(post.sys.firstPublishedAt).toLocaleDateString(
                                        locale,
                                        {
                                          year: 'numeric',
                                          month: 'short',
                                          day: 'numeric',
                                        }
                                      )}
                                    </time>
                                  </p>
                                )}

                                <h2 className="text-lg font-bold mb-3 text-white group-hover:text-primary-400 transition-colors duration-300 leading-tight">
                                  {post.title}
                                </h2>

                                <div className="inline-block mt-2 px-4 py-1.5 rounded-lg bg-primary-500/30 text-white group-hover:bg-primary-500 transition-all duration-300 text-xs font-medium">
                                  {tPostCard('READ_ARTICLE')}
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

              {/* Pagination controls */}
              {renderPagination()}
            </div>
          )}
        </div>

        {isPreview && (
          <div className="fixed bottom-4 right-4 p-4 bg-black/90 border border-primary-500 text-white rounded-lg shadow-xl z-50">
            <p className="font-bold text-sm text-primary-400">{tPreview('TITLE')}</p>
            <p className="text-xs text-white/80">{tPreview('DESCRIPTION')}</p>
          </div>
        )}
      </div>
    </>
  );
}

// Optional: If you want to statically generate paths for known locales for SSG.
// This is useful if your locales are fixed.
// export async function generateStaticParams() {
//   const supportedLocales = ['en', 'fr']; // Example: define or fetch your supported locales
//   return supportedLocales.map((locale) => ({ locale }));
// }
