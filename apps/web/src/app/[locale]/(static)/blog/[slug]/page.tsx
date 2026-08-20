import { blogPath, toHreflang } from "@bloxswaps/common";
import type { Href } from "@web/data/Navigation";
import env from "@web/env.mts";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import CmsBanner from "@web/src/components/cms/CmsBanner";
import JsonLd from "@web/src/components/JsonLd";
import { redirect } from "@web/src/i18n/navigation";
import { routing } from "@web/src/i18n/routing";
import { getRedirect } from "@web/src/lib/api/public-content";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import { generateBreadcrumbListSchema } from "@web/src/utils/seo";
import type { Metadata, Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import AlsoRead from "../_components/AlsoRead";
import BlogAlternatesSetter from "../_components/BlogAlternatesSetter";
import CategoryDropdown from "../_components/CategoryDropdown";
import GooglePreferredSource from "../_components/GooglePreferredSource";
import { TableOfContents } from "../_components/TableOfContents";
import {
  extractTiptapHeadings,
  TiptapRenderer,
} from "../_components/TiptapRenderer";
import {
  type BlogPost,
  getAllBlogPosts,
  getAllCategories,
  getBlogPost,
  getCategory,
  getRelatedPosts,
  isoDate,
} from "../_utils";

export const revalidate = 86400;
export const dynamicParams = true;

// Anchor for the summary heading
const SUMMARY_HEADING_ID = "quick-summary";

const postUrl = (locale: BlogPost["locale"], slug: BlogPost["slug"]) =>
  `${env.NEXT_PUBLIC_SITE_DOMAIN}${blogPath(locale, encodeURIComponent(slug))}`;

// Non-ASCII slugs (Cyrillic, Arabic) reach us percent-encoded; a malformed raw
// path would throw in decodeURIComponent and surface as a 500, so fall back to
// the raw value and let the missing-post lookup handle it.
function decodeSlug(rawSlug: string): string {
  try {
    return decodeURIComponent(rawSlug);
  } catch {
    return rawSlug;
  }
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/blog/[slug]">): Promise<Metadata> {
  const { slug: rawSlug, locale } = await params;
  const slug = decodeSlug(rawSlug);
  if (!hasLocale(routing.locales, locale)) return notFound();

  const t = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_POST.METADATA",
  });
  const post = await getBlogPost(slug, locale);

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

  const title = post.metaTitle || post.title || t("DEFAULT_POST_TITLE");
  const description =
    post.metaDescription || post.excerpt || t("DEFAULT_POST_DESCRIPTION");
  const url = postUrl(locale, slug);
  const imageUrl = post.featuredImageUrl;
  const publishedTime = isoDate(post.publishedAt);
  const authorNames = post.authors.map(({ name }) => name);

  // hreflang from the post's other published locales — slugs differ per locale
  const languages: Record<string, string> = {};
  for (const alternate of post.alternates) {
    languages[toHreflang(alternate.locale)] = postUrl(
      alternate.locale,
      alternate.slug,
    );
  }

  // x-default points at the English version when available, else the current URL
  languages["x-default"] = languages.en ?? url;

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
      authors: authorNames.length ? authorNames : undefined,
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
  try {
    const staticParams: {
      slug: BlogPost["slug"];
      locale: BlogPost["locale"];
    }[] = [];
    for (const locale of routing.locales) {
      const allPosts = await getAllBlogPosts(locale);
      for (const post of allPosts)
        staticParams.push({ slug: post.slug, locale });
    }
    return staticParams;
  } catch {
    return [];
  }
}

export default async function BlogPostPage({
  params,
}: PageProps<"/[locale]/blog/[slug]">) {
  const { slug: rawSlug, locale } = await params;
  const slug = decodeSlug(rawSlug);

  if (!hasLocale(routing.locales, locale)) return notFound();

  const post = await getBlogPost(slug, locale);

  // A renamed slug leaves a Redirect row behind, so a miss is checked against those before
  // giving up — otherwise every link published under the old slug would drop to the index.
  // toPath already carries its locale prefix, so this uses Next's redirect rather than the
  // locale-aware one, which would prefix it a second time.
  if (!post) {
    const moved = await getRedirect(blogPath(locale, slug));
    // toPath is authored in the CMS and read at request time, so it cannot be one of Next's
    // build-time known routes — this is the one place the typed-route guarantee can't hold.
    if (moved) permanentRedirect(moved.toPath as Route);

    return redirect({ href: "/blog", locale });
  }

  const localePrefix = locale === routing.defaultLocale ? "" : `${locale}/`;
  const { title, body, authors, category, excerpt, publishedAt } = post;

  const [localisedCategory, relatedPosts, allCategories] = await Promise.all([
    getCategory(category.slug, locale),
    getRelatedPosts(category.slug, slug, locale),
    getAllCategories(locale),
  ]);

  // Lets a reader jump to another game's articles without going back to the index. Sorted in the
  // reader's own locale, since the names are translated.
  const categoryOptions = allCategories
    .map((item) => ({
      slug: item.slug,
      title: item.name,
      href: `/${localePrefix}blog/category/${item.slug}`,
      iconUrl: item.iconUrl,
    }))
    .sort((a, b) => a.title.localeCompare(b.title, locale));

  const tContent = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_POST.CONTENT",
  });
  const tBreadcrumbs = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_POST.BREADCRUMBS",
  });
  const tToc = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_POST.TABLE_OF_CONTENTS",
  });
  const tAlsoRead = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_POST.ALSO_READ",
  });

  const headings = [
    ...(excerpt
      ? [{ id: SUMMARY_HEADING_ID, text: tContent("SUMMARY_LABEL"), level: 2 }]
      : []),
    ...extractTiptapHeadings(body),
  ];

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: tBreadcrumbs("HOME"), href: "/" as Href },
    { label: tBreadcrumbs("BLOG"), href: "/blog" as Href },
    {
      label: localisedCategory?.name ?? tBreadcrumbs("UNTITLED_CATEGORY"),
      href: `/blog/category/${category.slug}` as Href,
    },
    {
      label: title,
      href: `/blog/${slug}` as Href,
    },
  ];

  const breadcrumbSchema = generateBreadcrumbListSchema(
    breadcrumbItems,
    locale,
  );

  const blogPostingSchema = {
    "@context": "https://schema.org", // Context might be redundant if part of a graph, but good for standalone
    "@type": "BlogPosting",
    headline: title,
    image: post.featuredImageUrl ? [post.featuredImageUrl] : [],
    datePublished: isoDate(publishedAt),
    // schema.org takes either a single Person or an array, so a co-written post credits everyone.
    author: authors.length
      ? authors.map(({ name, avatarUrl }) => ({
          "@type": "Person",
          name,
          image: avatarUrl,
        }))
      : undefined,
    publisher: {
      "@type": "Organization",
      name: env.NEXT_PUBLIC_SITE_NAME,
      logo: {
        "@type": "ImageObject",
        url: `${env.NEXT_PUBLIC_SITE_DOMAIN}/logo.png`,
      },
    },
    description: excerpt,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": postUrl(locale, slug),
    },
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [blogPostingSchema, breadcrumbSchema],
  };

  const blogTocBlock = headings.length > 0 && (
    <TableOfContents headings={headings} translations={tToc} />
  );

  const blogAlsoReadBlock = relatedPosts.length > 0 && (
    <AlsoRead
      categorySlug={category.slug}
      locale={locale}
      localePrefix={localePrefix}
      posts={relatedPosts}
      title={tAlsoRead("TITLE")}
      viewMoreLabel={tAlsoRead("VIEW_MORE")}
    />
  );

  return (
    <div className="min-h-screen py-24 mt-10">
      <div className="relative mx-auto w-full max-w-432 px-4 sm:px-6">
        <div className="absolute inset-0 bg-custom-radial opacity-10 pointer-events-none" />

        {/* Structured Data */}
        <JsonLd data={jsonLd} />
        <BlogAlternatesSetter
          alternates={Object.fromEntries(
            post.alternates.map(({ locale, slug }) => [locale, slug]),
          )}
        />

        <div className="relative z-10 xl:ps-88 xl:pe-88">
          <Breadcrumbs
            items={breadcrumbItems}
            locale={locale}
            renderSchema={false}
          />

          <Link
            className="inline-flex items-center text-accent-hover hover:text-accent-hover transition-colors mb-8 group text-sm font-medium"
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

          {post.featuredImageUrl && (
            <div className="relative aspect-video w-full mb-8 rounded-xl overflow-hidden">
              <Image
                fill
                alt={post.featuredImageAlt || title}
                className="object-cover"
                loading="eager"
                src={post.featuredImageUrl}
              />
              <div className="absolute inset-0 bg-linear-to-t from-dark to-transparent opacity-70" />
            </div>
          )}
        </div>

        <div className="relative z-10 flex flex-col gap-8 xl:grid xl:grid-cols-[20rem_minmax(0,1fr)_20rem] xl:items-start xl:gap-8">
          {/* Table of Contents — collapsible above the article until it becomes a rail at xl */}
          <aside className="xl:sticky xl:top-18 xl:self-start xl:max-h-[calc(100vh-5rem)] xl:overflow-y-auto xl:will-change-transform">
            {blogTocBlock}
          </aside>

          <article className="min-w-0">
            <div className="bg-dark-blue-two border border-blueGrey/10 rounded-xl shadow-lg">
              <div className="p-2 md:p-10">
                <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-6 text-white leading-tight">
                  {title}
                </h1>

                <div className="flex flex-wrap items-center text-sm text-white/60 mb-8 pb-8 border-b border-blueGrey/20">
                  {authors.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mr-6 mb-2">
                      <span className="font-medium text-white/80">
                        {tContent("BY_AUTHOR_PREFIX")}
                      </span>
                      {authors.map((author) => (
                        <Link
                          key={author.id}
                          className="flex items-center group/author"
                          href={
                            `/${localePrefix}author/${author.slug}` as Route
                          }
                        >
                          {/* The name carries the byline, so an author without an avatar is still
                              credited — previously the whole byline hung on the image existing. */}
                          {author.avatarUrl && (
                            <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-accent/30 mr-3 shrink-0">
                              <Image
                                alt={author.name}
                                className="object-cover w-full h-full"
                                height={40}
                                src={author.avatarUrl}
                                width={40}
                              />
                            </div>
                          )}
                          <p className="font-medium text-white/80 group-hover/author:text-accent-hover transition-colors duration-200">
                            {author.name}
                          </p>
                        </Link>
                      ))}
                    </div>
                  )}

                  {publishedAt && (
                    <p className="flex items-center mb-2">
                      <svg
                        className="w-4 h-4 mr-2 text-accent"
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
                      <time
                        className="text-white/80"
                        dateTime={isoDate(publishedAt) ?? undefined}
                      >
                        {new Date(publishedAt).toLocaleDateString(locale, {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                      </time>
                    </p>
                  )}

                  <GooglePreferredSource />
                </div>

                {excerpt && (
                  <div className="mb-8 rounded-e-lg border-s-4 border-accent bg-blueGrey/10 p-5">
                    <h2
                      className="mb-2 scroll-mt-24 text-xs font-semibold uppercase tracking-wider text-accent"
                      id={SUMMARY_HEADING_ID}
                    >
                      {tContent("SUMMARY_LABEL")}
                    </h2>
                    <p className="text-base leading-relaxed text-white/85 md:text-lg">
                      {excerpt}
                    </p>
                  </div>
                )}

                <div className="prose-lg max-w-none">
                  <TiptapRenderer doc={body} />
                </div>

                {/* Rendered here rather than inside the body: a banner is assigned to the post,
                    not placed at a point in its text. */}
                {post.banners.map((banner) => (
                  <CmsBanner key={banner.id} banner={banner} />
                ))}

                {/* The category switcher, plus the only links into the tag pages — without those
                    each tag is an orphan that only the sitemap knows about. */}
                {(categoryOptions.length > 0 || post.tags.length > 0) && (
                  <div className="mt-10 flex flex-wrap items-center gap-2 border-t border-blueGrey/20 pt-6">
                    <CategoryDropdown
                      activeHref={`/${localePrefix}blog/category/${category.slug}`}
                      activeSlug={category.slug}
                      activeTitle={
                        localisedCategory?.name ??
                        tBreadcrumbs("UNTITLED_CATEGORY")
                      }
                      categories={categoryOptions}
                      label={tContent("CATEGORIES_LABEL")}
                    />
                    {post.tags.map((tag) => (
                      <Link
                        key={tag.id}
                        className="rounded-full border border-blueGrey/30 px-3 py-1 text-sm text-white/70 transition-colors hover:border-accent/50 hover:text-accent"
                        href={`/${localePrefix}blog/tag/${tag.slug}` as Route}
                      >
                        {tag.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </article>

          {/* Related posts rail */}
          <aside className="xl:sticky xl:top-18 xl:self-start xl:max-h-[calc(100vh-5rem)] xl:overflow-y-auto xl:will-change-transform">
            {blogAlsoReadBlock}
          </aside>
        </div>
      </div>
    </div>
  );
}
