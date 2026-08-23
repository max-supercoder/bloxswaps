import type { Href } from "@web/data/Navigation";
import env from "@web/env.mts";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import JsonLd from "@web/src/components/JsonLd";
import { redirect } from "@web/src/i18n/navigation";
import { routing } from "@web/src/i18n/routing";
import { getContentfulClient } from "@web/src/lib/contentful/contentfulClient";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import {
  generateBreadcrumbListSchema,
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import BlogPagination from "../../_components/BlogPagination";
import BlogPostCard from "../../_components/BlogPostCard";
import NoPostsEmptyState from "../../_components/NoPostsEmptyState";
import {
  getAuthorHref,
  getTag,
  getTagPosts,
  sortPostsByDate,
} from "../../_utils";
import { parsePage } from "../../_utils/pagination";

const POSTS_PER_PAGE = 15;

export const revalidate = 86400;
export const dynamicParams = true;

export async function generateStaticParams() {
  try {
    const client = getContentfulClient({ preview: false });
    const result = await client.GetTagCollection({
      limit: 100,
      preview: false,
      locale: routing.defaultLocale,
    });
    const slugs = (result.tagCollection?.items ?? []).flatMap((tag) =>
      tag?.slug ? [tag.slug] : [],
    );
    return routing.locales.flatMap((locale) =>
      slugs.map((tagSlug) => ({ locale, tagSlug })),
    );
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/[locale]/blog/tag/[tagSlug]">): Promise<Metadata> {
  const { tagSlug, locale } = await params;
  const { page: pageParam } = await searchParams;
  const currentPage = parsePage(pageParam);

  if (!hasLocale(routing.locales, locale)) return notFound();

  const [t, tPagination] = await Promise.all([
    getTranslations({ locale, namespace: "PAGES.BLOG_TAG.METADATA" }),
    getTranslations({ locale, namespace: "COMMON.PAGINATION" }),
  ]);

  const tag = await getTag(tagSlug, locale, false);

  if (!tag) {
    return {
      title: t("TAG_NOT_FOUND_TITLE"),
      description: t("TAG_NOT_FOUND_DESCRIPTION"),
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const tagTitle = tag.title ?? tagSlug;
  const baseTitle = t("TITLE", { tag: tagTitle });
  const title =
    currentPage > 1
      ? tPagination("PAGED_TITLE", { title: baseTitle, page: currentPage })
      : baseTitle;
  const description = t("DESCRIPTION", { tag: tagTitle });
  const url = generateCanonicalUrl(
    `/blog/tag/${tagSlug}`,
    locale,
    routing.defaultLocale,
    currentPage,
  );
  const languages = generateHreflangAlternates(
    `/blog/tag/${tagSlug}`,
    routing.locales,
    routing.defaultLocale,
    currentPage,
  );

  return {
    title,
    description,
    robots: { index: true, follow: true },
    alternates: {
      canonical: url,
      languages,
    },
    openGraph: {
      title,
      description,
      url,
      siteName: env.NEXT_PUBLIC_SITE_NAME,
      type: "website",
      images: tag.featuredImage?.url
        ? [
            {
              url: tag.featuredImage.url,
              alt: tag.featuredImage.title || tagTitle,
              width: 1200,
              height: 630,
            },
          ]
        : [],
    },
  };
}

export default async function TagPage({
  params,
  searchParams,
}: PageProps<"/[locale]/blog/tag/[tagSlug]">) {
  const { tagSlug, locale } = await params;
  const { page: pageParam } = await searchParams;
  const currentPage = parsePage(pageParam);

  if (!hasLocale(routing.locales, locale)) return notFound();

  const t = await getTranslations({ locale, namespace: "PAGES.BLOG_TAG" });

  const tag = await getTag(tagSlug, locale, false);

  if (!tag) {
    return redirect({ href: "/blog", locale });
  }

  const posts = await getTagPosts(tagSlug, locale, false);
  const sortedPosts = sortPostsByDate(posts);

  const totalPosts = sortedPosts.length;
  const totalPages = Math.max(1, Math.ceil(totalPosts / POSTS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * POSTS_PER_PAGE;
  const pagePosts = sortedPosts.slice(pageStart, pageStart + POSTS_PER_PAGE);

  const localePrefix = locale === routing.defaultLocale ? "" : `${locale}/`;
  const tagTitle = tag.title ?? tagSlug;

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: t("BREADCRUMBS.HOME"), href: "/" },
    { label: t("BREADCRUMBS.BLOG"), href: "/blog" },
    {
      label: tagTitle,
      href: `/blog/tag/${tagSlug}` as Href,
    },
  ];

  const breadcrumbSchema = generateBreadcrumbListSchema(
    breadcrumbItems,
    locale,
  );

  const tagUrl = generateCanonicalUrl(
    `/blog/tag/${tagSlug}`,
    locale,
    routing.defaultLocale,
  );

  const collectionPageSchema = {
    "@type": "CollectionPage",
    "@id": tagUrl,
    name: tag.title,
    description: tag.description || undefined,
    url: tagUrl,
    inLanguage: locale,
    isPartOf: {
      "@type": "WebSite",
      name: env.NEXT_PUBLIC_SITE_NAME,
      url: env.NEXT_PUBLIC_SITE_DOMAIN,
    },
    hasPart: sortedPosts.filter(Boolean).map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      url: generateCanonicalUrl(
        `/blog/${post.slug}`,
        post.language?.code ?? locale,
        routing.defaultLocale,
      ),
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
        <div className="relative h-[40vh] min-h-100">
          {tag.featuredImage?.url ? (
            <Image
              fill
              priority
              alt={
                tag.featuredImage.title ||
                tagTitle ||
                t("HERO.DEFAULT_TAG_IMAGE_ALT")
              }
              className="object-cover"
              src={tag.featuredImage.url}
            />
          ) : (
            <div className="absolute inset-0 bg-custom-radial opacity-20" />
          )}
          <div className="absolute inset-0 bg-linear-to-b from-dark/80 via-dark/60 to-dark" />
          <div className="absolute inset-0 flex items-center">
            <div className="container mx-auto px-4 sm:px-6 mt-10">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-4">
                {t.rich("HERO.TITLE", {
                  tag: tagTitle,
                  accent: (chunks) => (
                    <span className="before:text-accent before:content-['#']">
                      {chunks}
                    </span>
                  ),
                })}
              </h1>
              <p className="text-xl text-white/80 max-w-3xl">
                {tag.description ||
                  t("HERO.DEFAULT_DESCRIPTION", { tag: tagTitle })}
              </p>
            </div>
          </div>
        </div>

        <div className="container mx-auto px-4 sm:px-6 py-12 max-w-6xl relative z-10">
          <Breadcrumbs
            items={breadcrumbItems}
            locale={locale}
            renderSchema={false}
          />

          <div className="text-2xl font-bold text-white mb-8 pb-2 border-b border-blueGrey/20 mt-8">
            <span>
              {t("POSTS_SECTION.TITLE_PREFIX")}{" "}
              <span className="text-accent">#{tagTitle}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {pagePosts.map((post) => {
              if (!post?.slug) return null;
              const postLocale = post.language?.code ?? locale;
              const postPrefix =
                postLocale === routing.defaultLocale ? "" : `${postLocale}/`;
              return (
                <BlogPostCard
                  key={post.sys.id}
                  href={`/${postPrefix}blog/${post.slug}`}
                  title={post.title}
                  description={post.description}
                  imageUrl={post.image?.url}
                  imageAlt={
                    post.image?.title ||
                    post.title ||
                    t("POSTS_SECTION.DEFAULT_POST_IMAGE_ALT")
                  }
                  date={post.sys.firstPublishedAt}
                  authorName={post.author?.name}
                  authorHref={getAuthorHref(post.author?.name, postPrefix)}
                  locale={postLocale}
                />
              );
            })}
          </div>

          <BlogPagination
            page={safePage}
            totalPages={totalPages}
            basePath={`/${localePrefix}blog/tag/${tagSlug}`}
          />

          {posts.length === 0 && (
            <NoPostsEmptyState
              message={t("NO_POSTS.MESSAGE")}
              backLabel={t("NO_POSTS.BACK_TO_BLOG_LINK")}
              backHref="/blog"
            />
          )}
        </div>
      </div>
    </div>
  );
}
