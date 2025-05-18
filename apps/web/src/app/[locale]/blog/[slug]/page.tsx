import { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ContentfulRichText } from '../../../../components/contentful/RichText';
import { GetBlogPostBySlugQuery } from '../../../../lib/__generated/sdk'; // For typing the post
import { getContentfulClient } from '../../../../lib/contentfulClient';
import generateSEO from '../../../../utils/seo'; // Assuming your seo utils are here

// Revalidate every hour, or more frequently if needed
export const revalidate = 3600;

interface BlogPostPageProps {
  params: Promise<{ slug: string; locale: string }>;
  searchParams?: Promise<{ preview?: string; secret?: string }>;
}

// Type for a single blog post item, ensuring it can be null or undefined.
// We extract the type of one item from the 'items' array.
type MultilingualBlogPageItem = NonNullable<
  GetBlogPostBySlugQuery['multilingualBlogPageCollection']
>['items'][number];

async function getBlogPost(
  slug: string,
  locale: string,
  preview = false
): Promise<MultilingualBlogPageItem | null> {
  // Return type adjusted
  const client = getContentfulClient({ preview, locale });
  try {
    const contentfulLocale = locale === 'en' ? 'en-US' : locale;
    const result = await client.GetBlogPostBySlug({ slug, preview, locale: contentfulLocale });
    // Ensure collection and items exist, then take the first item.
    const post = result.multilingualBlogPageCollection?.items?.[0];
    return post || null; // Return post or null explicitly
  } catch (error) {
    console.error(
      `Error fetching blog post by slug (slug: ${slug}, locale: ${locale}, preview: ${preview}):`,
      error
    );
    return null;
  }
}

// Function to get latest blog posts, excluding the current one
async function getLatestPosts(
  locale: string,
  currentPostSlug: string,
  preview = false
): Promise<MultilingualBlogPageItem[]> {
  const contentfulLocale = locale === 'en' ? 'en-US' : locale;
  const client = getContentfulClient({ preview, locale: contentfulLocale });

  try {
    const result = await client.GetBlogPostCollection({
      limit: 4, // Fetch 4 in case one is the current post
      preview,
      locale: contentfulLocale,
    });

    // Filter out the current post and limit to 3 items
    const filteredPosts =
      result.multilingualBlogPageCollection?.items
        ?.filter((item) => item?.slug !== currentPostSlug && !!item)
        .slice(0, 3) || [];

    return filteredPosts as MultilingualBlogPageItem[];
  } catch (error) {
    console.error(
      `Error fetching latest blog posts (locale: ${contentfulLocale}, preview: ${preview}):`,
      error
    );
    return [];
  }
}

// Generate metadata for the page
export async function generateMetadata({
  params,
  searchParams,
}: BlogPostPageProps): Promise<Metadata> {
  const { slug, locale } = await params; // Added await here
  const sp = (await searchParams) || {}; // Safely await and provide default
  const { preview, secret } = sp;
  const isPreview =
    preview === 'true' &&
    secret === process.env.CONTENTFUL_PREVIEW_SECRET &&
    !!process.env.CONTENTFUL_PREVIEW_SECRET;
  const post = await getBlogPost(slug, locale, isPreview);

  if (!post) {
    return generateSEO({
      title: 'Post Not Found',
      description: 'The blog post you are looking for could not be found.',
    });
  }

  return generateSEO({
    title: post.title || 'Blog Post',
    description: 'Read this exciting blog post.',
    openGraph: {
      title: post.title || 'Blog Post',
      description: 'Read this exciting blog post.',
      images: post.image?.url ? [{ url: post.image.url }] : [],
      type: 'article',
      publishedTime: post.sys.firstPublishedAt || undefined,
      url: `/${locale}/blog/${slug}`, // Used destructured slug and locale
    },
  });
}

// Define the locales your Contentful space supports and you want to build for
const SUPPORTED_CONTENTFUL_LOCALES_FOR_BUILD = ['en', 'fr']; // e.g., URL locales

export async function generateStaticParams() {
  const client = getContentfulClient({ preview: false });
  const staticParams: Array<{ slug: string; locale: string }> = [];

  for (const locale of SUPPORTED_CONTENTFUL_LOCALES_FOR_BUILD) {
    const contentfulLocale = locale === 'en' ? 'en-US' : locale; // Adjust if 'fr' maps to 'fr-FR' etc.
    try {
      const allPosts = await client.GetBlogPostCollection({ limit: 100, locale: contentfulLocale });
      const localePosts =
        allPosts.multilingualBlogPageCollection?.items
          .filter((item) => !!item?.slug)
          .map((item) => ({
            slug: item!.slug!,
            locale: locale, // Use the original URL locale for the param
          })) || [];
      staticParams.push(...localePosts);
    } catch (error) {
      // Log error for the specific locale but continue with other locales
      console.error(`Error fetching slugs for locale '${locale}' in generateStaticParams:`, error);
      // Optionally, if a locale is critical and fails, you might choose to throw the error
      // or handle it by not adding any params for that locale.
    }
  }
  return staticParams;
}

export default async function BlogPostPage({ params, searchParams }: BlogPostPageProps) {
  const { slug, locale } = await params; // Added await here
  const sp = (await searchParams) || {}; // Safely await and provide default
  const { preview, secret } = sp;
  const isPreview =
    preview === 'true' &&
    secret === process.env.CONTENTFUL_PREVIEW_SECRET &&
    !!process.env.CONTENTFUL_PREVIEW_SECRET;

  // params.slug is the human-readable slug from the URL
  const post = await getBlogPost(slug, locale, isPreview);

  if (!post) {
    notFound();
  }

  // Fetch latest posts for backlinking, excluding the current post
  const latestPosts = await getLatestPosts(locale, slug, isPreview);

  // Destructure slug here if you need it directly from the post object, though params.slug is also available
  const { title, sys, image, body, author, slug: postSlugFromData } = post;

  return (
    <div className="min-h-screen bg-dark pt-12 pb-20">
      <div className="container mx-auto px-4 sm:px-6 relative">
        <div className="absolute inset-0 bg-custom-radial opacity-10 pointer-events-none" />

        <article className="relative z-10 max-w-4xl mx-auto">
          <Link
            className="inline-flex items-center text-primary-400 hover:text-primary-300 transition-colors mb-8 group text-sm font-medium"
            href={`/${locale}/blog`}
          >
            <svg
              className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:-translate-x-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M10 19l-7-7m0 0l7-7m-7 7h18"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
              />
            </svg>
            Back to Blog
          </Link>

          {image?.url && (
            <div className="relative w-full h-64 md:h-[400px] lg:h-[500px] mb-8 rounded-xl overflow-hidden">
              <Image
                fill
                priority
                alt={image.title || title || 'Blog post cover image'}
                className="object-cover"
                src={image.url}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-dark to-transparent opacity-70" />
            </div>
          )}

          <div className="bg-dark-blue-two border border-blueGrey/10 rounded-xl overflow-hidden shadow-lg">
            <div className="p-6 md:p-10">
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-6 text-white leading-tight">
                {title}
              </h1>

              <div className="flex flex-wrap items-center text-sm text-white/60 mb-8 pb-8 border-b border-blueGrey/20">
                {author?.profileImage && (
                  <div className="flex items-center mr-6 mb-2">
                    <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-primary-500/30 mr-3 flex-shrink-0">
                      <Image
                        alt={author.name || 'Author'}
                        className="object-cover w-full h-full"
                        height={40}
                        src={author.profileImage.url || ''}
                        width={40}
                      />
                    </div>
                    {author?.name && <p className="font-medium text-white/80">By {author.name}</p>}
                  </div>
                )}

                {sys.firstPublishedAt && (
                  <p className="flex items-center mb-2">
                    <svg
                      className="w-4 h-4 mr-2 text-primary-500"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                      />
                    </svg>
                    <time className="text-white/80" dateTime={sys.firstPublishedAt}>
                      {new Date(sys.firstPublishedAt).toLocaleDateString(locale, {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </time>
                  </p>
                )}
              </div>

              {body?.json && (
                <div className="prose-lg max-w-none mx-auto">
                  <ContentfulRichText
                    json={body.json}
                    links={{
                      assets: {
                        block: body.links?.assets?.block?.filter(Boolean) as any,
                      },
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </article>

        {/* Recommended Posts Section - show either recommended posts or latest posts */}
        {(post.recommendedPostsCollection?.items?.length || latestPosts.length > 0) && (
          <section className="relative z-10 mt-16 pt-12 border-t border-blueGrey/20 max-w-6xl mx-auto">
            <h2 className="text-2xl font-bold mb-8 text-white">
              {post.recommendedPostsCollection?.items?.length ? (
                <span>
                  You Might Also <span className="text-primary-500">Enjoy</span>
                </span>
              ) : (
                <span>
                  Latest <span className="text-primary-500">Articles</span>
                </span>
              )}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {/* Display recommended posts if available, otherwise show latest posts */}
              {(post.recommendedPostsCollection?.items?.length
                ? post.recommendedPostsCollection.items
                : latestPosts
              ).map((recPost: any) => {
                // Skip items that are not valid blog posts
                if (!recPost || !('sys' in recPost) || !('slug' in recPost)) return null;

                // Type guard to check if it's a blog post
                const isBlogPost =
                  recPost.__typename === 'MultilingualBlogPage' ||
                  ('slug' in recPost && 'title' in recPost);

                if (!isBlogPost) return null;

                return (
                  <Link
                    key={recPost.sys.id}
                    className="block group"
                    href={`/${locale}/blog/${recPost.slug}`}
                  >
                    <article className="h-full flex flex-col overflow-hidden bg-dark-blue-two rounded-xl transition-all duration-300 hover:shadow-[0_0_20px_rgba(234,56,77,0.15)] border border-blueGrey/10 hover:border-primary-500/20 group-hover:translate-y-[-4px]">
                      {recPost.image?.url && (
                        <div className="relative w-full h-44 overflow-hidden">
                          <Image
                            fill
                            alt={recPost.image.title || recPost.title || 'Related post image'}
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                            src={recPost.image.url}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-70" />

                          {/* Category badge */}
                          <div className="absolute top-3 left-3 z-10">
                            <span className="px-2 py-1 bg-primary-500/90 text-white text-xs uppercase tracking-wider rounded-full font-medium">
                              Article
                            </span>
                          </div>
                        </div>
                      )}
                      <div className="flex-grow p-5 flex flex-col">
                        {/* Safe check for publication date with type assertion */}
                        {'sys' in recPost && 'firstPublishedAt' in recPost.sys && (
                          <p className="text-xs text-primary-400 mb-2 font-medium flex items-center">
                            <time dateTime={String((recPost.sys as any).firstPublishedAt)}>
                              {new Date(
                                String((recPost.sys as any).firstPublishedAt)
                              ).toLocaleDateString(locale, {
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric',
                              })}
                            </time>
                          </p>
                        )}

                        <h3 className="text-lg font-bold mb-3 text-white group-hover:text-primary-400 transition-colors duration-300">
                          {recPost.title}
                        </h3>
                        <div className="mt-auto pt-3 flex items-center">
                          <span className="text-primary-500 font-medium group-hover:text-primary-400 transition-all duration-300 flex items-center text-sm">
                            Read article
                            <svg
                              className="w-3.5 h-3.5 ml-2 transition-transform duration-300 group-hover:translate-x-1"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                              xmlns="http://www.w3.org/2000/svg"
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
                      </div>
                    </article>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {isPreview && (
        <div className="fixed bottom-4 right-4 p-4 bg-black/90 border border-primary-500 text-white rounded-lg shadow-xl z-50">
          <p className="font-bold text-sm text-primary-400">Preview Mode Active</p>
          <p className="text-xs text-white/80">You are viewing draft content.</p>
        </div>
      )}
    </div>
  );
}
