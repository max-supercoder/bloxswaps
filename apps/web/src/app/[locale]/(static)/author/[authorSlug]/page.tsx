import type { Href } from "@web/data/Navigation";
import env from "@web/env.mts";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import JsonLd from "@web/src/components/JsonLd";
import { permanentRedirect } from "@web/src/i18n/navigation";
import { routing } from "@web/src/i18n/routing";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import {
  generateBreadcrumbListSchema,
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import type { Metadata } from "next";
import Image from "next/image";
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
import { SiRoblox } from "react-icons/si";
import BlogPagination from "../../blog/_components/BlogPagination";
import BlogPostCard from "../../blog/_components/BlogPostCard";
import NoPostsEmptyState from "../../blog/_components/NoPostsEmptyState";
import {
  authorNameToSlug,
  getAllBlogPosts,
  sortPostsByDate,
} from "../../blog/_utils";

const POSTS_PER_PAGE = 15;

export const revalidate = 86400;
export const dynamicParams = true;

// Resolve an author by slug, falling back to the default locale so the author
// page stays accessible for locales that don't have posts by this author yet
async function findAuthorBySlug(authorSlug: string, locale: string) {
  const authorFromPosts = (
    posts: Awaited<ReturnType<typeof getAllBlogPosts>>,
  ) =>
    posts
      .map((p) => p?.author)
      .find((a) => a?.name && authorNameToSlug(a.name) === authorSlug);

  const author = authorFromPosts(await getAllBlogPosts(locale, false));
  if (author?.name || locale === routing.defaultLocale) return author;
  return authorFromPosts(await getAllBlogPosts(routing.defaultLocale, false));
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/[locale]/author/[authorSlug]">): Promise<Metadata> {
  const { authorSlug, locale } = await params;
  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, parseInt(String(pageParam || "1"), 10));

  if (!hasLocale(routing.locales as readonly Locale[], locale))
    return notFound();

  const t = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_AUTHOR.METADATA",
  });

  const author = await findAuthorBySlug(authorSlug, locale);

  if (!author?.name)
    return {
      title: t("AUTHOR_NOT_FOUND_TITLE"),
      description: t("AUTHOR_NOT_FOUND_DESCRIPTION"),
      robots: { index: false, follow: false },
    };

  const title = `${author.name} | ${env.NEXT_PUBLIC_SITE_NAME}`;
  const description = t("DESCRIPTION", { name: author.name });
  const canonicalUrl = generateCanonicalUrl(
    `/author/${authorSlug}`,
    locale,
    routing.defaultLocale,
  );
  const languages = generateHreflangAlternates(
    `/author/${authorSlug}`,
    routing.locales,
    routing.defaultLocale,
  );

  return {
    title,
    description,
    robots:
      currentPage > 1
        ? { index: false, follow: true }
        : { index: true, follow: true },
    alternates: { canonical: canonicalUrl, languages },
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
    twitter: {
      card: "summary",
      title,
      description,
      images: author.profileImage?.url ? [author.profileImage.url] : [],
      creator: env.NEXT_PUBLIC_SITE_X,
    },
  };
}

export async function generateStaticParams() {
  try {
    const slugSet = new Set<string>();
    for (const locale of routing.locales) {
      const posts = await getAllBlogPosts(locale, false);
      for (const post of posts) {
        if (post?.author?.name) slugSet.add(authorNameToSlug(post.author.name));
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
}: PageProps<"/[locale]/author/[authorSlug]">) {
  const { authorSlug, locale } = await params;
  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, parseInt(String(pageParam || "1"), 10));

  if (!hasLocale(routing.locales, locale)) return notFound();

  const tAuthorPage = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_AUTHOR",
  });

  const author = await findAuthorBySlug(authorSlug, locale);

  if (!author?.name) return permanentRedirect({ href: "/blog", locale });

  // bioTranslations is a Contentful JSON field keyed by locale; fall back to the
  // default `bio` field (English) when this locale has no translation yet.
  const bioByLocale = author.bioTranslations as
    | Partial<Record<Locale, string>>
    | null
    | undefined;
  const localizedBio = bioByLocale?.[locale] ?? author.bio ?? null;

  // Posts for this locale only — when the author has none here yet, the grid
  // falls back to the empty state rather than redirecting away.
  const allPosts = await getAllBlogPosts(locale, false);
  const authorPosts = allPosts.filter(
    (p) => p?.author?.name && authorNameToSlug(p.author.name) === authorSlug,
  );

  // Sort newest first
  const sortedPosts = sortPostsByDate(authorPosts);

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
      ? { pathname: `/${localePrefix}author/${authorSlug}` }
      : {
          pathname: `/${localePrefix}author/${authorSlug}`,
          query: { page },
        };

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: tAuthorPage("BREADCRUMBS.HOME"), href: "/" },
    { label: tAuthorPage("BREADCRUMBS.BLOG"), href: "/blog" },
    { label: author.name, href: `/author/${authorSlug}` as Href },
  ];

  const breadcrumbSchema = generateBreadcrumbListSchema(
    breadcrumbItems,
    locale,
  );

  const authorUrl = generateCanonicalUrl(
    `/author/${authorSlug}`,
    locale,
    routing.defaultLocale,
  );

  const personSchema = {
    "@type": "Person",
    "@id": authorUrl,
    name: author.name,
    url: authorUrl,
    ...(author.jobTitle && { jobTitle: author.jobTitle }),
    ...(localizedBio && { description: localizedBio }),
    ...(author.profileImage?.url && {
      image: {
        "@type": "ImageObject",
        url: author.profileImage.url,
      },
    }),
    ...(author.socialLinks?.length && {
      sameAs: author.socialLinks.filter(Boolean),
    }),
    worksFor: {
      "@type": "Organization",
      name: env.NEXT_PUBLIC_SITE_NAME,
      url: env.NEXT_PUBLIC_SITE_DOMAIN,
    },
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
                  <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-accent/30">
                    <Image
                      alt={
                        author.profileImage.title ||
                        author.name ||
                        tAuthorPage("HERO.DEFAULT_AUTHOR_IMAGE_ALT")
                      }
                      className="object-cover w-full h-full"
                      height={112}
                      src={author.profileImage.url}
                      width={112}
                    />
                  </div>
                ) : (
                  <div className="w-28 h-28 rounded-full bg-accent/10 border-4 border-accent/30 flex items-center justify-center">
                    <svg
                      className="w-12 h-12 text-accent/50"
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
                        "roblox.com": { label: "Roblox", Icon: SiRoblox },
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
                          className="text-white/40 hover:text-accent-hover transition-colors duration-200"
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
                {localizedBio && (
                  <p className="text-white/70 text-sm leading-relaxed">
                    {localizedBio}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Posts section heading */}
          <div className="text-2xl font-bold text-white mb-8 pb-2 border-b border-blueGrey/20">
            {tAuthorPage("POSTS_SECTION.TITLE_PREFIX")}{" "}
            <span className="text-accent">{author.name}</span>
          </div>

          {/* Posts grid */}
          {pagePosts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {pagePosts.map((post) => {
                if (!post?.sys?.id || !post.slug) return null;
                return (
                  <BlogPostCard
                    key={post.sys.id}
                    href={`/${localePrefix}blog/${post.slug}`}
                    title={post.title}
                    description={post.description}
                    imageUrl={post.image?.url}
                    imageAlt={
                      post.image?.title ||
                      post.title ||
                      tAuthorPage("POSTS_SECTION.DEFAULT_POST_IMAGE_ALT")
                    }
                    imageContainerClass="aspect-video"
                    date={post.sys.firstPublishedAt}
                    locale={locale}
                    readMoreLabel={tAuthorPage(
                      "POSTS_SECTION.READ_ARTICLE_LINK",
                    )}
                  />
                );
              })}
            </div>
          ) : (
            <NoPostsEmptyState
              message={tAuthorPage("NO_POSTS.MESSAGE")}
              backLabel={tAuthorPage("NO_POSTS.BACK_TO_BLOG_LINK")}
              backHref="/blog"
            />
          )}

          <BlogPagination
            safePage={safePage}
            totalPages={totalPages}
            prevHref={authorHref(safePage - 1)}
            nextHref={authorHref(safePage + 1)}
            previousLabel={tAuthorPage("PAGINATION.PREVIOUS")}
            nextLabel={tAuthorPage("PAGINATION.NEXT")}
          />
        </div>
      </div>
    </div>
  );
}
