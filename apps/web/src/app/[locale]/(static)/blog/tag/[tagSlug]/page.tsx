import type { Href } from "@web/data/Navigation";
import env from "@web/env.mts";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import JsonLd from "@web/src/components/JsonLd";
import { redirect } from "@web/src/i18n/navigation";
import { routing } from "@web/src/i18n/routing";
import { getTagBySlug } from "@web/src/lib/api/public-content";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import {
  generateBreadcrumbListSchema,
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import type { Metadata, Route } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import BlogPagination from "../../_components/BlogPagination";
import BlogPostCard from "../../_components/BlogPostCard";
import NoPostsEmptyState from "../../_components/NoPostsEmptyState";
import {
  getAllTags,
  getTagPosts,
  isoDate,
  sortPostsByDate,
} from "../../_utils";

const POSTS_PER_PAGE = 15;

const localizedUrl = (locale: string, path: string) =>
  `${env.NEXT_PUBLIC_SITE_DOMAIN}/${
    locale === routing.defaultLocale ? "" : `${locale}/`
  }${path}`;

export const revalidate = 86400;
// A tag created in the CMS must serve immediately, without waiting for a deploy to pre-render it.
export const dynamicParams = true;

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/[locale]/blog/tag/[tagSlug]">): Promise<Metadata> {
  const { tagSlug, locale } = await params;
  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, parseInt(String(pageParam || "1"), 10));

  if (!hasLocale(routing.locales, locale)) return notFound();

  const [t, tPagination] = await Promise.all([
    getTranslations({ locale, namespace: "PAGES.BLOG_TAG.METADATA" }),
    getTranslations({ locale, namespace: "COMMON.PAGINATION" }),
  ]);

  const tag = await getTagBySlug(tagSlug);

  if (!tag) {
    return {
      title: t("TAG_NOT_FOUND_TITLE"),
      description: t("TAG_NOT_FOUND_DESCRIPTION"),
      robots: { index: false, follow: false },
    };
  }

  const baseTitle = t("TITLE", { tag: tag.name });
  const title =
    currentPage > 1
      ? tPagination("PAGED_TITLE", { title: baseTitle, page: currentPage })
      : baseTitle;

  // Self-referencing canonical, and hreflang for all 21 locales plus x-default — a tag's slug is
  // the same in every language, so one path drives the whole set.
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
    description: t("DESCRIPTION", { tag: tag.name }),
    robots: { index: true, follow: true },
    alternates: { canonical: url, languages },
    openGraph: {
      title,
      description: t("DESCRIPTION", { tag: tag.name }),
      url,
      siteName: env.NEXT_PUBLIC_SITE_NAME,
      type: "website",
    },
  };
}

export default async function TagPage({
  params,
  searchParams,
}: PageProps<"/[locale]/blog/tag/[tagSlug]"> & {
  searchParams: Promise<{ page?: string }>;
}) {
  const { tagSlug, locale } = await params;
  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, parseInt(String(pageParam || "1"), 10));

  if (!hasLocale(routing.locales, locale)) return notFound();

  const t = await getTranslations({ locale, namespace: "PAGES.BLOG_TAG" });

  const tag = await getTagBySlug(tagSlug);
  if (!tag) return redirect({ href: "/blog", locale });

  const sortedPosts = sortPostsByDate(await getTagPosts(tagSlug, locale));

  const totalPages = Math.max(
    1,
    Math.ceil(sortedPosts.length / POSTS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * POSTS_PER_PAGE;
  const pagePosts = sortedPosts.slice(pageStart, pageStart + POSTS_PER_PAGE);

  const localePrefix = locale === routing.defaultLocale ? "" : `${locale}/`;

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: t("BREADCRUMBS.HOME"), href: "/" },
    { label: t("BREADCRUMBS.BLOG"), href: "/blog" },
    { label: tag.name, href: `/blog/tag/${tagSlug}` as Href },
  ];

  const tagUrl = localizedUrl(locale, `blog/tag/${tagSlug}`);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      generateBreadcrumbListSchema(breadcrumbItems, locale),
      {
        "@type": "CollectionPage",
        "@id": tagUrl,
        name: tag.name,
        description: t("METADATA.DESCRIPTION", { tag: tag.name }),
        url: tagUrl,
        inLanguage: locale,
        isPartOf: {
          "@type": "WebSite",
          name: env.NEXT_PUBLIC_SITE_NAME,
          url: env.NEXT_PUBLIC_SITE_DOMAIN,
        },
        hasPart: sortedPosts.map((post) => ({
          "@type": "BlogPosting",
          headline: post.title,
          url: localizedUrl(post.locale, `blog/${post.slug}`),
          ...(post.publishedAt && { datePublished: isoDate(post.publishedAt) }),
        })),
      },
    ],
  };

  return (
    <div className="min-h-screen -mt-24 pt-16 pb-24">
      <JsonLd data={jsonLd} />

      <div className="container mx-auto px-4 sm:px-6 py-12 max-w-6xl relative z-10">
        <div className="mt-16 mb-8">
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
            {t.rich("HERO.TITLE", {
              tag: tag.name,
              accent: (chunks) => <span className="text-accent">{chunks}</span>,
            })}
          </h1>
          <p className="text-lg text-white/70 max-w-3xl">
            {t("HERO.DEFAULT_DESCRIPTION", { tag: tag.name })}
          </p>
        </div>

        <Breadcrumbs
          items={breadcrumbItems}
          locale={locale}
          renderSchema={false}
        />

        <div className="text-2xl font-bold text-white mb-8 pb-2 border-b border-blueGrey/20 mt-8">
          <span>
            {t("POSTS_SECTION.TITLE_PREFIX")}{" "}
            <span className="text-accent">{tag.name}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {pagePosts.map((post) => (
            <BlogPostCard
              key={post.id}
              href={`/${localePrefix}blog/${post.slug}` as Route}
              title={post.title}
              description={post.excerpt}
              imageUrl={post.featuredImageUrl}
              imageAlt={post.featuredImageAlt || post.title}
              date={isoDate(post.publishedAt)}
              locale={locale}
            />
          ))}
        </div>

        <BlogPagination
          page={safePage}
          totalPages={totalPages}
          basePath={`/${localePrefix}blog/tag/${tagSlug}`}
        />

        {sortedPosts.length === 0 && (
          <NoPostsEmptyState
            message={t("NO_POSTS.MESSAGE")}
            backLabel={t("NO_POSTS.BACK_TO_BLOG_LINK")}
            backHref="/blog"
          />
        )}
      </div>
    </div>
  );
}

export async function generateStaticParams() {
  try {
    const tags = await getAllTags();
    return routing.locales.flatMap((locale) =>
      tags.map(({ slug }) => ({ locale, tagSlug: slug })),
    );
  } catch {
    return [];
  }
}
