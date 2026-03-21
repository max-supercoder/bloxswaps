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
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import BlogPagination from "../../_components/BlogPagination";
import BlogPostCard from "../../_components/BlogPostCard";
import NoPostsEmptyState from "../../_components/NoPostsEmptyState";
import { getCategory, getCategoryPosts, sortPostsByDate } from "../../_utils";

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
  const sortedPosts = sortPostsByDate(posts as BlogPost[]);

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
                <BlogPostCard
                  key={post.sys.id}
                  href={`/${post.locale === "en" ? "" : `${post.locale}/`}blog/${post.slug}`}
                  title={post.title}
                  description={post.description}
                  imageUrl={post.image?.url}
                  imageAlt={
                    post.image?.title ||
                    post.title ||
                    tPostsSection("DEFAULT_POST_IMAGE_ALT")
                  }
                  imageContainerClass="aspect-square"
                  badge={category.title || undefined}
                  date={post.sys.firstPublishedAt}
                  locale={locale}
                  readMoreLabel={tPostsSection("READ_ARTICLE_LINK")}
                />
              );
            })}
          </div>

          <BlogPagination
            safePage={safePage}
            totalPages={totalPages}
            prevHref={categoryHref(safePage - 1)}
            nextHref={categoryHref(safePage + 1)}
            previousLabel={tPagination("PREVIOUS")}
            nextLabel={tPagination("NEXT")}
          />

          {posts.length === 0 && (
            <NoPostsEmptyState
              message={tNoPosts("MESSAGE")}
              backLabel={tNoPosts("BACK_TO_BLOG_LINK")}
              backHref={`/${locale === "en" ? "" : `${locale}/`}blog`}
            />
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
