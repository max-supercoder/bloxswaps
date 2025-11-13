import { ContentfulRichText } from "@web/src/components/contentful/RichText";
import { routing } from "@web/src/i18n/routing";
import { GetBlogPostBySlugQuery } from "@web/src/lib/contentful/__generated/sdk"; // For typing the post
import { getContentfulClient } from "@web/src/lib/contentful/contentfulClient";
import { generateBreadcrumbListSchema } from "@web/src/utils/seo"; // Import for breadcrumbs
// Assuming your seo utils are here
import { BLOCKS } from "@contentful/rich-text-types";
import { Href } from "@web/data/Navigation";
import env from "@web/env.mjs";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import { JsonLd } from "@web/src/components/Jsonld";
import { redirect } from "@web/src/i18n/navigation";
import { Locale } from "@web/src/i18n/request";
import { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import { Metadata } from "next";
import { getTranslations } from "next-intl/server"; // Import getTranslations
import Image from "next/image";
import Link from "next/link";

export const revalidate = 3600;

interface BlogPostPageProps {
  params: Promise<{ slug: string; locale: Locale }>;
}

type BlogPageItem = NonNullable<GetBlogPostBySlugQuery["blogCollection"]>["items"][number];

async function getBlogPost(
  slug: string,
  locale: string,
  preview = false,
): Promise<BlogPageItem | null> {
  const client = getContentfulClient({ preview });
  try {
    const result = await client.GetBlogPostBySlug({ slug, preview, locale });
    const post = result.blogCollection?.items?.[0];
    return post as BlogPageItem | null;
  } catch (error) {
    console.error(
      `Error fetching blog post by slug (slug: ${slug}, locale: ${locale}, preview: ${preview}):`,
      error,
    );
    return null;
  }
}

async function getLatestPosts(
  locale: string,
  currentPostSlug: string,
  preview = false,
): Promise<BlogPageItem[]> {
  const client = getContentfulClient({ preview });

  try {
    const result = await client.GetBlogPostCollection({
      limit: 4,
      preview,
      locale,
    });

    const filteredPosts =
      result.blogCollection?.items
        ?.filter((item) => item?.slug !== currentPostSlug && !!item)
        .slice(0, 3) || [];

    return filteredPosts as BlogPageItem[];
  } catch (error) {
    console.error(
      `Error fetching latest blog posts (locale: ${locale}, preview: ${preview}):`,
      error,
    );
    return [];
  }
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug, locale } = await params;
  const t = await getTranslations({ locale, namespace: "PAGES.BLOG_POST.METADATA" });
  const post = await getBlogPost(slug, locale, false);

  if (!post) {
    return {
      title: t("POST_NOT_FOUND_TITLE"),
      description: t("POST_NOT_FOUND_DESCRIPTION"),
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const title = post.title || t("DEFAULT_POST_TITLE");
  const description = post.description || t("DEFAULT_POST_DESCRIPTION");
  const url = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${locale === "en" ? "" : `${locale}/`}blog/${slug}`;
  const imageUrl = post.image?.url;
  const publishedTime = post.sys.firstPublishedAt;
  const authorName = post.author?.name;

  // Generate language-specific URLs
  const languages = Object.fromEntries(
    routing.locales.map((lang) => [
      lang,
      `${env.NEXT_PUBLIC_SITE_DOMAIN}/${lang === "en" ? "" : `${lang}/`}blog/${slug}`,
    ]),
  );

  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages,
    },
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      title,
      description,
      url,
      siteName: env.NEXT_PUBLIC_SITE_NAME ?? undefined,
      type: "article",
      publishedTime: publishedTime ?? undefined,
      authors: authorName ? [authorName] : undefined,
      images:
        imageUrl != null
          ? [
              {
                url: imageUrl,
                alt: title,
                width: 1200,
                height: 630,
              },
            ]
          : [],
    },
    twitter: {
      card: "summary_large_image",
      site: env.NEXT_PUBLIC_SITE_DOMAIN,
      creator: env.NEXT_PUBLIC_SITE_X,
      title,
      description,
      images: imageUrl ? [imageUrl] : [],
    },
  };
}

export async function generateStaticParams() {
  const client = getContentfulClient({ preview: false });
  const staticParams: Array<{ slug: string; locale: string }> = [];

  for (const locale of routing.locales) {
    try {
      const allPosts = await client.GetBlogPostCollection({ limit: 100, locale });
      const localePosts =
        allPosts.blogCollection?.items
          .filter((item) => !!item?.slug)
          .map((item) => ({
            slug: item!.slug!,
            locale: locale,
          })) || [];
      staticParams.push(...localePosts);
    } catch (error) {
      console.error(`Error fetching slugs for locale '${locale}' in generateStaticParams:`, error);
    }
  }
  return staticParams;
}

function extractHeadings(richTextJson: any) {
  const headings: { id: string; text: string; level: number }[] = [];

  if (!richTextJson || !richTextJson.content) {
    return headings;
  }

  // Recursively process content nodes
  const processNode = (node: any, level = 0) => {
    // Check if node is a heading (h1-h6)
    if (node.nodeType.startsWith("heading-")) {
      const headingLevel = parseInt(node.nodeType.split("-")[1]);
      const text = node.content?.[0]?.value || "";
      // Create ID from heading text (slug-like format)
      const id = text
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, "-");

      headings.push({ id, text, level: headingLevel });
    }

    // Process child nodes
    if (node.content && Array.isArray(node.content)) {
      node.content.forEach((childNode: any) => void processNode(childNode, level + 1));
    }
  };

  // Process all top-level nodes
  richTextJson.content.forEach((node: any) => void processNode(node));

  return headings;
}

// Helper function to check if locale is RTL
function isRTL(locale: string): boolean {
  // Common RTL languages
  const rtlLocales = ["ar", "he", "fa", "ur"];
  return rtlLocales.includes(locale);
}

// Table of Contents component
function TableOfContents({
  headings,
  locale,
  translations,
}: {
  headings: { id: string; text: string; level: number }[];
  locale: string;
  translations: any;
}) {
  if (headings.length === 0) {
    return null;
  }

  const rtl = isRTL(locale);

  // Function to get the proper padding class based on heading level and direction
  const getPaddingClass = (level: number) => {
    const padding =
      {
        1: 0,
        2: 3,
        3: 6,
        4: 9,
        5: 12,
        6: 16,
      }[level] || 0;

    return rtl ? `pr-${padding}` : `pl-${padding}`;
  };

  return (
    <div className="hidden lg:block bg-dark-blue-two border border-blueGrey/10 rounded-xl p-6 max-h-[calc(100vh-10rem)] overflow-y-auto">
      <h3 className="text-xl font-bold mb-4 text-white">{translations("TITLE")}</h3>
      <ul className={`space-y-2 ${rtl ? "text-right" : "text-left"}`}>
        {headings.map((heading) => (
          <li key={heading.id} className={`${getPaddingClass(heading.level)}`}>
            <a
              className="text-white/70 hover:text-primary-400 transition-colors block py-1 text-sm font-medium"
              href={`#${heading.id}`}
            >
              {heading.text}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Custom renderer for headings that adds IDs for scrolling
const richTextOptions = {
  renderNode: {
    [BLOCKS.HEADING_1]: (node: any, children: any) => {
      const text = node.content?.[0]?.value || "";
      const id = text
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, "-");
      return (
        <h1 className="scroll-mt-24" id={id}>
          {children}
        </h1>
      );
    },
    [BLOCKS.HEADING_2]: (node: any, children: any) => {
      const text = node.content?.[0]?.value || "";
      const id = text
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, "-");
      return (
        <h2 className="scroll-mt-24" id={id}>
          {children}
        </h2>
      );
    },
    [BLOCKS.HEADING_3]: (node: any, children: any) => {
      const text = node.content?.[0]?.value || "";
      const id = text
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, "-");
      return (
        <h3 className="scroll-mt-24" id={id}>
          {children}
        </h3>
      );
    },
    [BLOCKS.HEADING_4]: (node: any, children: any) => {
      const text = node.content?.[0]?.value || "";
      const id = text
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, "-");
      return (
        <h4 className="scroll-mt-24" id={id}>
          {children}
        </h4>
      );
    },
    [BLOCKS.HEADING_5]: (node: any, children: any) => {
      const text = node.content?.[0]?.value || "";
      const id = text
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, "-");
      return (
        <h5 className="scroll-mt-24" id={id}>
          {children}
        </h5>
      );
    },
    [BLOCKS.HEADING_6]: (node: any, children: any) => {
      const text = node.content?.[0]?.value || "";
      const id = text
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, "-");
      return (
        <h6 className="scroll-mt-24" id={id}>
          {children}
        </h6>
      );
    },
  },
};

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug, locale } = await params;

  const post = await getBlogPost(slug, locale, false);

  if (!post) {
    return redirect({ href: "/blog", locale });
  }

  const latestPosts = await getLatestPosts(locale, slug, false);
  const { title, sys, image, body, author, category, description } = post;
  const tContent = await getTranslations({ locale, namespace: "PAGES.BLOG_POST.CONTENT" });
  const tBreadcrumbs = await getTranslations({ locale, namespace: "PAGES.BLOG_POST.BREADCRUMBS" });
  const tToc = await getTranslations({ locale, namespace: "PAGES.BLOG_POST.TABLE_OF_CONTENTS" });

  const headings = body?.json ? extractHeadings(body.json) : [];

  const breadcrumbItemsForSchema: BreadcrumbItem[] = [
    { label: tBreadcrumbs("HOME"), href: "/" as Href },
    { label: tBreadcrumbs("BLOG"), href: "/blog" as Href },
    ...(category && "title" in category && "slug" in category && category.slug
      ? [
          {
            label: category.title || tBreadcrumbs("UNTITLED_CATEGORY"),
            href: `/blog/category/${category.slug}` as Href,
          },
        ]
      : []),
    { label: title || tBreadcrumbs("UNTITLED_POST"), href: `/blog/${slug}` as Href },
  ].map((item) => ({ ...item, label: item.label || tBreadcrumbs("UNTITLED_POST") }));

  const breadcrumbSchema = generateBreadcrumbListSchema(breadcrumbItemsForSchema, locale);

  // Generate JSON-LD structured data
  const blogPostingSchema = {
    "@context": "https://schema.org", // Context might be redundant if part of a graph, but good for standalone
    "@type": "BlogPosting",
    headline: title,
    image: image?.url ? [image.url] : [],
    datePublished: sys.firstPublishedAt,
    author: author
      ? {
          "@type": "Person",
          name: author.name,
          image: author.profileImage?.url,
        }
      : undefined,
    publisher: {
      "@type": "Organization",
      name: env.NEXT_PUBLIC_SITE_NAME,
      logo: {
        "@type": "ImageObject",
        url: `${env.NEXT_PUBLIC_SITE_DOMAIN}/logo.png`,
      },
    },
    description: description,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${env.NEXT_PUBLIC_SITE_DOMAIN}/${locale === "en" ? "" : `${locale}/`}blog/${slug}`,
    },
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [blogPostingSchema, breadcrumbSchema],
  };

  const breadcrumbItemsForVisual: BreadcrumbItem[] = [
    { label: tBreadcrumbs("HOME"), href: "/" as Href },
    { label: tBreadcrumbs("BLOG"), href: "/blog" as Href },
    ...(category && "title" in category && "slug" in category
      ? [
          {
            label: category.title || tBreadcrumbs("UNTITLED_CATEGORY"),
            href: `/blog/category/${category.slug}` as Href,
          },
        ]
      : []),
    { label: title || tBreadcrumbs("UNTITLED_POST"), href: `/blog/${slug}` as Href },
  ].map((item) => ({
    ...item,
    label: item.label || tBreadcrumbs("UNTITLED_POST"), // Fallback again just in case
  }));

  return (
    <div className="min-h-screen bg-dark -mt-16 py-24">
      <div className="lg:container mx-auto px-0 sm:px-6 relative">
        <div className="absolute inset-0 bg-custom-radial opacity-10 pointer-events-none" />

        <article className="relative z-10 max-w-full lg:max-w-6xl mx-auto px-4">
          {/* Structured Data */}
          <JsonLd data={jsonLd} />

          <Breadcrumbs items={breadcrumbItemsForVisual} locale={locale} renderSchema={false} />

          <Link
            className="inline-flex items-center text-primary-400 hover:text-primary-300 transition-colors mb-8 group text-sm font-medium"
            href={`/${locale === "en" ? "" : `${locale}/`}blog`}
          >
            <svg
              className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:-translate-x-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <title>Back to blogs arrow</title>
              <path
                d="M10 19l-7-7m0 0l7-7m-7 7h18"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
              />
            </svg>
            {tContent("BACK_TO_BLOG")}
          </Link>

          {image?.url && (
            <div className="relative w-full h-64 md:h-[400px] lg:h-[500px] mb-8 rounded-xl overflow-hidden">
              <Image
                fill
                alt={image.title || title || tContent("DEFAULT_COVER_IMAGE_ALT")}
                className="object-cover"
                loading="eager"
                src={image.url}
              />
              <div className="absolute inset-0 bg-linear-to-t from-dark to-transparent opacity-70" />
            </div>
          )}

          <div className="bg-dark-blue-two border border-blueGrey/10 rounded-xl shadow-lg">
            <div className="p-2 md:p-10">
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-6 text-white leading-tight">
                {title}
              </h1>

              <div className="flex flex-wrap items-center text-sm text-white/60 mb-8 pb-8 border-b border-blueGrey/20">
                {author?.profileImage && (
                  <div className="flex items-center mr-6 mb-2">
                    <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-primary-500/30 mr-3 shrink-0">
                      <Image
                        alt={author.name || tContent("DEFAULT_AUTHOR_IMAGE_ALT")}
                        className="object-cover w-full h-full"
                        height={40}
                        src={author.profileImage.url || ""}
                        width={40}
                      />
                    </div>
                    {author?.name && (
                      <p className="font-medium text-white/80">
                        {tContent("BY_AUTHOR_PREFIX")}
                        {author.name}
                      </p>
                    )}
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
                      <title>Publication date</title>
                      <path
                        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                      />
                    </svg>
                    <time className="text-white/80" dateTime={sys.firstPublishedAt}>
                      {new Date(sys.firstPublishedAt).toLocaleDateString(locale, {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </time>
                  </p>
                )}
              </div>

              <div className="flex flex-col lg:flex-row gap-10">
                {/* Main Content */}
                <div className={`${isRTL(locale) ? "lg:order-2" : ""} flex-1 prose-lg max-w-none`}>
                  {body?.json && (
                    <ContentfulRichText
                      json={body.json}
                      links={{
                        assets: {
                          block: body.links?.assets?.block?.filter(Boolean) as any,
                        },
                      }}
                      options={richTextOptions}
                    />
                  )}
                </div>

                {/* Sidebar with Table of Contents */}
                <div className={`${isRTL(locale) ? "lg:order-1" : ""} lg:w-72 shrink-0`}>
                  <div className="lg:sticky lg:top-24">
                    {headings.length > 0 && (
                      <TableOfContents headings={headings} locale={locale} translations={tToc} />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </article>

        {/* Recommended Posts Section - show either recommended posts or latest posts */}
        {latestPosts.length > 0 && (
          <section className="relative z-10 mt-16 pt-12 border-t border-blueGrey/20 max-w-full lg:max-w-6xl mx-auto px-4">
            <h2 className="text-2xl font-bold mb-8 text-white">
              {latestPosts.length ? (
                <>
                  {tContent("RECOMMENDED_POSTS_TITLE_PREFIX")}
                  <span className="text-primary-500">
                    {tContent("RECOMMENDED_POSTS_TITLE_HIGHLIGHT")}
                  </span>
                </>
              ) : (
                <>
                  {tContent("LATEST_ARTICLES_TITLE_PREFIX")}
                  <span className="text-primary-500">
                    {tContent("LATEST_ARTICLES_TITLE_HIGHLIGHT")}
                  </span>
                </>
              )}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {/* Display recommended posts if available, otherwise show latest posts */}
              {latestPosts.map((recPost: any) => {
                // Skip items that are not valid blog posts
                if (!recPost || !("sys" in recPost) || !("slug" in recPost)) return null;

                // Type guard to check if it's a blog post
                const isBlogPost =
                  recPost.__typename === "Blog" || ("slug" in recPost && "title" in recPost);

                if (!isBlogPost) return null;

                return (
                  <Link
                    key={recPost.sys.id}
                    className="block group"
                    href={`/${locale === "en" ? "" : `${locale}/`}blog/${recPost.slug}`}
                  >
                    <article className="h-full flex flex-col overflow-hidden bg-dark-blue-two rounded-xl transition-all duration-300 hover:shadow-[0_0_20px_rgba(234,56,77,0.15)] border border-blueGrey/10 hover:border-primary-500/20 group-hover:translate-y-[-4px]">
                      {recPost.image?.url && (
                        <div className="relative w-full h-44 overflow-hidden">
                          <Image
                            fill
                            alt={
                              recPost.image.title ||
                              recPost.title ||
                              tContent("DEFAULT_RELATED_POST_IMAGE_ALT")
                            }
                            className="object-contain transition-transform duration-500 group-hover:scale-105"
                            loading="lazy"
                            src={recPost.image.url}
                          />
                          <div className="absolute inset-0 bg-linear-to-t from-black/60 to-transparent opacity-70" />

                          {/* Category badge */}
                          <div className="absolute top-3 left-3 z-10">
                            <span className="px-2 py-1 bg-primary-500/90 text-white text-xs uppercase tracking-wider rounded-full font-medium">
                              {tContent("ARTICLE_BADGE")}
                            </span>
                          </div>
                        </div>
                      )}
                      <div className="grow p-5 flex flex-col">
                        {recPost && recPost.sys && (
                          <p className="text-xs text-primary-400 mb-2 font-medium flex items-center">
                            <time dateTime={String(recPost.sys.firstPublishedAt)}>
                              {new Date(String(recPost.sys.firstPublishedAt)).toLocaleDateString(
                                locale,
                                {
                                  year: "numeric",
                                  month: "long",
                                  day: "numeric",
                                },
                              )}
                            </time>
                          </p>
                        )}

                        <h3 className="text-lg font-bold mb-3 text-white group-hover:text-primary-400 transition-colors duration-300">
                          {recPost.title}
                        </h3>
                        <div className="mt-auto pt-3 flex items-center">
                          <span className="text-primary-500 font-medium group-hover:text-primary-400 transition-all duration-300 flex items-center text-sm">
                            {tContent("READ_ARTICLE_LINK")}
                            <svg
                              className="w-3.5 h-3.5 ml-2 transition-transform duration-300 group-hover:translate-x-1"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                              xmlns="http://www.w3.org/2000/svg"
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
          </section>
        )}
      </div>
    </div>
  );
}
