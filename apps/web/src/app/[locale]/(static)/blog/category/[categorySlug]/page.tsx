import type { Href } from "@web/data/Navigation";
import env from "@web/env.mts";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import JsonLd from "@web/src/components/JsonLd";
import { redirect } from "@web/src/i18n/navigation";
import { routing } from "@web/src/i18n/routing";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import {
  generateBreadcrumbListSchema,
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import type { Metadata, Route } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import BlogPagination from "../../_components/BlogPagination";
import BlogPostCard from "../../_components/BlogPostCard";
import NoPostsEmptyState from "../../_components/NoPostsEmptyState";
import {
  getAllCategories,
  getCategory,
  getCategoryPosts,
  isoDate,
  sortPostsByDate,
} from "../../_utils";

const POSTS_PER_PAGE = 15;

const localizedUrl = (locale: string, path: string) =>
  `${env.NEXT_PUBLIC_SITE_DOMAIN}/${
    locale === routing.defaultLocale ? "" : `${locale}/`
  }${path}`;

export const revalidate = 86400;
export const dynamicParams = true;

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/[locale]/blog/category/[categorySlug]">): Promise<Metadata> {
  const { categorySlug, locale } = await params;
  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, parseInt(String(pageParam || "1"), 10));

  if (!hasLocale(routing.locales as readonly Locale[], locale))
    return notFound();

  const [t, tPagination] = await Promise.all([
    getTranslations({ locale, namespace: "PAGES.BLOG_CATEGORY.METADATA" }),
    getTranslations({ locale, namespace: "COMMON.PAGINATION" }),
  ]);

  const category = await getCategory(categorySlug, locale);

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

  const baseTitle =
    category.metaTitle || `${category.name} - ${t("TITLE_SUFFIX")}`;
  const title =
    currentPage > 1
      ? tPagination("PAGED_TITLE", { title: baseTitle, page: currentPage })
      : baseTitle;
  const description =
    category.metaDescription ||
    category.pageDescription ||
    `${t("DESCRIPTION_PREFIX")} ${category.name}`;
  const url = generateCanonicalUrl(
    `/blog/category/${categorySlug}`,
    locale,
    routing.defaultLocale,
    currentPage,
  );
  const languages = generateHreflangAlternates(
    `/blog/category/${categorySlug}`,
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
      images: category.featuredImageUrl
        ? [
            {
              url: category.featuredImageUrl,
              alt: category.name,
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

  if (!hasLocale(routing.locales, locale)) return notFound();

  const t = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_CATEGORY",
  });

  const category = await getCategory(categorySlug, locale);

  if (!category) {
    return redirect({ href: "/blog", locale });
  }

  const posts = await getCategoryPosts(categorySlug, locale);

  // Sort posts by publication date (newest first)
  const sortedPosts = sortPostsByDate(posts);

  const totalPosts = sortedPosts.length;
  const totalPages = Math.max(1, Math.ceil(totalPosts / POSTS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * POSTS_PER_PAGE;
  const pagePosts = sortedPosts.slice(pageStart, pageStart + POSTS_PER_PAGE);

  const localePrefix = locale === routing.defaultLocale ? "" : `${locale}/`;

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: t("BREADCRUMBS.HOME"), href: "/" },
    { label: t("BREADCRUMBS.BLOG"), href: "/blog" },
    {
      label: category.name,
      href: `/blog/category/${categorySlug}` as Href,
    },
  ];

  const breadcrumbSchema = generateBreadcrumbListSchema(
    breadcrumbItems,
    locale,
  );

  const categoryUrl = localizedUrl(locale, `blog/category/${categorySlug}`);

  const collectionPageSchema = {
    "@type": "CollectionPage",
    "@id": categoryUrl,
    name: category.name,
    description: category.pageDescription || undefined,
    url: categoryUrl,
    inLanguage: locale,
    isPartOf: {
      "@type": "WebSite",
      name: env.NEXT_PUBLIC_SITE_NAME,
      url: env.NEXT_PUBLIC_SITE_DOMAIN,
    },
    ...(category.featuredImageUrl && {
      image: {
        "@type": "ImageObject",
        url: category.featuredImageUrl,
      },
    }),
    hasPart: sortedPosts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      url: localizedUrl(post.locale, `blog/${post.slug}`),
      ...(post.publishedAt && { datePublished: isoDate(post.publishedAt) }),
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
        {/* Hero Section */}
        <div className="relative h-[40vh] min-h-[400px]">
          {category.featuredImageUrl && (
            <Image
              fill
              priority
              alt={category.name}
              className="object-cover"
              src={category.featuredImageUrl}
            />
          )}
          <div className="absolute inset-0 bg-linear-to-b from-dark/80 via-dark/60 to-dark" />
          <div className="absolute inset-0 flex items-center">
            <div className="container mx-auto px-4 sm:px-6 mt-10">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-4">
                {category.name}
              </h1>
              <p className="text-xl text-white/80 max-w-3xl">
                {category.pageDescription ||
                  t("HERO.DEFAULT_DESCRIPTION", { game: category.name })}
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
              <span className="text-accent">{category.name}</span>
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
            basePath={`/${localePrefix}blog/category/${categorySlug}`}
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

export async function generateStaticParams() {
  try {
    const categories = await getAllCategories(routing.defaultLocale);
    return routing.locales.flatMap((locale) =>
      categories.map(({ slug }) => ({ locale, categorySlug: slug })),
    );
  } catch {
    return [];
  }
}
