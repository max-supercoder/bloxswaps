import type { Href } from "@web/data/Navigation";
import env from "@web/env.mjs";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import JsonLd from "@web/src/components/JsonLd";
import { permanentRedirect } from "@web/src/i18n/navigation";
import { routing } from "@web/src/i18n/routing";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import {
  generateBreadcrumbListSchema,
  generateCanonicalUrl,
} from "@web/src/utils/seo";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import {
  FaGithub,
  FaInstagram,
  FaLinkedin,
  FaTiktok,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";
import { FiGlobe } from "react-icons/fi";
import { authorNameToSlug, getAllBlogPosts } from "../../_utils";

const RobloxIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    fill="currentColor"
    viewBox="0 0 18 18"
    xmlns="http://www.w3.org/2000/svg"
  >
    <title>Roblox</title>
    <path d="M14.1945 18L0 14.1699L3.80625 0L18 3.83014L14.1945 18ZM11.511 7.56726L7.5495 6.47733L6.489 10.4327L10.4505 11.5227L11.511 7.56726Z" />
  </svg>
);

const POSTS_PER_PAGE = 15;

interface AuthorPageProps {
  params: Promise<{ authorSlug: string; locale: Locale }>;
  searchParams: Promise<{ page?: string }>;
}

export const revalidate = 86400;
export const dynamicParams = true;

export async function generateMetadata({
  params,
  searchParams,
}: AuthorPageProps): Promise<Metadata> {
  const { authorSlug, locale } = await params;
  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, parseInt(String(pageParam || "1"), 10));

  const t = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_AUTHOR.METADATA",
  });

  const allPosts = await getAllBlogPosts(locale, false);
  const author = allPosts
    .map((p) => p?.author)
    .find((a) => a?.name && authorNameToSlug(a.name) === authorSlug);

  if (!author?.name) {
    return {
      title: t("AUTHOR_NOT_FOUND_TITLE"),
      description: t("AUTHOR_NOT_FOUND_DESCRIPTION"),
      robots: { index: false, follow: false },
    };
  }

  const title = `${author.name} | ${env.NEXT_PUBLIC_SITE_NAME}`;
  const description = `Browse all BloxSwaps articles by ${author.name}. Read their Roblox news, MM2 guides, trading tips, and MM2 item value breakdowns.`;
  const canonicalUrl = generateCanonicalUrl(
    `/blog/author/${authorSlug}`,
    locale,
    routing.defaultLocale,
  );

  return {
    title,
    description,
    robots:
      currentPage > 1
        ? { index: false, follow: true }
        : { index: true, follow: true },
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: env.NEXT_PUBLIC_SITE_NAME,
      type: "profile",
      images: author.profileImage?.url
        ? [
            {
              url: author.profileImage.url,
              alt: author.profileImage.title || author.name,
              width: 1200,
              height: 630,
            },
          ]
        : [],
    },
  };
}

export async function generateStaticParams() {
  try {
    const slugSet = new Set<string>();
    for (const locale of routing.locales) {
      const posts = await getAllBlogPosts(locale, false);
      for (const post of posts) {
        if (post?.author?.name) {
          slugSet.add(authorNameToSlug(post.author.name));
        }
      }
    }
    return routing.locales.flatMap((locale) =>
      Array.from(slugSet).map((authorSlug) => ({ locale, authorSlug })),
    );
  } catch {
    return [];
  }
}

export default async function AuthorPage({
  params,
  searchParams,
}: AuthorPageProps) {
  const { authorSlug, locale } = await params;
  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, parseInt(String(pageParam || "1"), 10));

  if (!hasLocale(routing.locales as readonly Locale[], locale))
    return notFound();

  const tBreadcrumbs = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_AUTHOR.BREADCRUMBS",
  });
  const tHero = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_AUTHOR.HERO",
  });
  const tPostsSection = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_AUTHOR.POSTS_SECTION",
  });
  const tNoPosts = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_AUTHOR.NO_POSTS",
  });
  const tPagination = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_AUTHOR.PAGINATION",
  });

  const allPosts = await getAllBlogPosts(locale, false);

  // Find the author and their posts
  const authorPosts = allPosts.filter(
    (p) => p?.author?.name && authorNameToSlug(p.author.name) === authorSlug,
  );

  const author = authorPosts[0]?.author;

  if (!author?.name) {
    return permanentRedirect({ href: "/blog", locale });
  }

  // Sort newest first
  const sortedPosts = [...authorPosts].sort((a, b) => {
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

  const authorHref = (
    page: number,
  ): { pathname: string; query?: { page: number } } =>
    page === 1
      ? { pathname: `/${localePrefix}blog/author/${authorSlug}` }
      : {
          pathname: `/${localePrefix}blog/author/${authorSlug}`,
          query: { page },
        };

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: tBreadcrumbs("HOME"), href: "/" },
    { label: tBreadcrumbs("BLOG"), href: "/blog" },
    { label: author.name, href: `/blog/author/${authorSlug}` as Href },
  ];

  const breadcrumbSchema = generateBreadcrumbListSchema(
    breadcrumbItems,
    locale,
  );

  const authorUrl = generateCanonicalUrl(
    `/blog/author/${authorSlug}`,
    locale,
    routing.defaultLocale,
  );

  const personSchema = {
    "@type": "Person",
    "@id": authorUrl,
    name: author.name,
    url: authorUrl,
    ...(author.jobTitle && { jobTitle: author.jobTitle }),
    ...(author.bio && { description: author.bio }),
    ...(author.profileImage?.url && {
      image: {
        "@type": "ImageObject",
        url: author.profileImage.url,
      },
    }),
    ...(author.socialLinks?.length && {
      sameAs: author.socialLinks.filter(Boolean),
    }),
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [breadcrumbSchema, personSchema],
  };

  return (
    <div className="min-h-screen py-24 mt-10">
      <JsonLd data={jsonLd} />
      <div className="container mx-auto px-4 sm:px-6 relative">
        <div className="absolute inset-0 bg-custom-radial opacity-10 pointer-events-none" />

        <div className="relative z-10 max-w-6xl mx-auto">
          <Breadcrumbs
            items={breadcrumbItems}
            locale={locale}
            renderSchema={false}
          />

          {/* Author hero */}
          <div className="mt-8 mb-12 flex flex-col gap-6 bg-dark-blue-two border border-blueGrey/10 rounded-xl p-8">
            {/* Top row: avatar + name/jobTitle */}
            <div className="flex flex-col sm:flex-row items-center sm:items-center gap-6">
              {/* Avatar + social icons */}
              <div className="shrink-0 flex flex-col items-center gap-3">
                {author.profileImage?.url ? (
                  <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-primary-500/30">
                    <Image
                      alt={
                        author.profileImage.title ||
                        author.name ||
                        tHero("DEFAULT_AUTHOR_IMAGE_ALT")
                      }
                      className="object-cover w-full h-full"
                      height={112}
                      src={author.profileImage.url}
                      width={112}
                    />
                  </div>
                ) : (
                  <div className="w-28 h-28 rounded-full bg-primary-500/10 border-4 border-primary-500/30 flex items-center justify-center">
                    <svg
                      className="w-12 h-12 text-primary-500/50"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <title>Author avatar placeholder</title>
                      <path
                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                      />
                    </svg>
                  </div>
                )}

                {author.socialLinks && author.socialLinks.length > 0 && (
                  <div className="flex gap-2">
                    {author.socialLinks.filter(Boolean).map((url) => {
                      if (!url) return null;
                      let hostname = "";
                      try {
                        hostname = new URL(url).hostname.replace(/^www\./, "");
                      } catch {
                        hostname = "";
                      }

                      const platformMap: Record<
                        string,
                        {
                          label: string;
                          Icon: React.ComponentType<{ className?: string }>;
                        }
                      > = {
                        "linkedin.com": { label: "LinkedIn", Icon: FaLinkedin },
                        "twitter.com": {
                          label: "X (Twitter)",
                          Icon: FaXTwitter,
                        },
                        "x.com": { label: "X (Twitter)", Icon: FaXTwitter },
                        "instagram.com": {
                          label: "Instagram",
                          Icon: FaInstagram,
                        },
                        "github.com": { label: "GitHub", Icon: FaGithub },
                        "youtube.com": { label: "YouTube", Icon: FaYoutube },
                        "tiktok.com": { label: "TikTok", Icon: FaTiktok },
                        "roblox.com": { label: "Roblox", Icon: RobloxIcon },
                      };

                      const platform = platformMap[hostname] ?? {
                        label: "Website",
                        Icon: FiGlobe,
                      };
                      const { label, Icon } = platform;

                      return (
                        <a
                          key={url}
                          href={url}
                          rel="noopener noreferrer"
                          target="_blank"
                          aria-label={label}
                          className="text-white/40 hover:text-primary-400 transition-colors duration-200"
                        >
                          <Icon className="w-5 h-5" />
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Name + jobTitle + bio */}
              <div className="flex flex-col text-center sm:text-left min-w-0">
                <h1 className="text-3xl md:text-4xl font-bold text-white mb-1">
                  {author.name}
                </h1>
                {author.jobTitle && (
                  <p className="text-white/60 text-sm mb-3">
                    {author.jobTitle}
                  </p>
                )}
                {author.bio && (
                  <p className="text-white/70 text-sm leading-relaxed">
                    {author.bio}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Posts section heading */}
          <div className="text-2xl font-bold text-white mb-8 pb-2 border-b border-blueGrey/20">
            {tPostsSection("TITLE_PREFIX")}{" "}
            <span className="text-primary-500">{author.name}</span>
          </div>

          {/* Posts grid */}
          {pagePosts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {pagePosts.map((post) => {
                if (!post?.sys?.id || !post.slug) return null;
                return (
                  <Link
                    key={post.sys.id}
                    className="block group"
                    href={`/${localePrefix}blog/${post.slug}`}
                  >
                    <article className="h-full flex flex-col overflow-hidden bg-dark-blue-two rounded-xl transition-all duration-300 hover:shadow-[0_0_20px_rgba(234,56,77,0.15)] border border-blueGrey/10 hover:border-primary-500/20 group-hover:-translate-y-1">
                      {post.image?.url && (
                        <div className="relative aspect-video w-full overflow-hidden">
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
          ) : (
            <div className="flex flex-col items-center justify-center py-20 bg-blueGrey/5 rounded-xl border border-blueGrey/10">
              <p className="text-xl text-white/70 mb-4">
                {tNoPosts("MESSAGE")}
              </p>
              <Link
                className="text-primary-400 hover:text-primary-300 transition-colors flex items-center"
                href={`/${localePrefix}blog`}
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

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 pt-12">
              {safePage > 1 ? (
                <Link
                  href={authorHref(safePage - 1)}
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
                  href={authorHref(safePage + 1)}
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
        </div>
      </div>
    </div>
  );
}
