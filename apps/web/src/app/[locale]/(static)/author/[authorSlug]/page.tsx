import type { AuthorSocialLinkDto } from "@bloxswaps/dto";
import type { Href } from "@web/data/Navigation";
import env from "@web/env.mts";
import {
  type TiptapNode,
  TiptapRenderer,
  tiptapToPlainText,
} from "@web/src/app/[locale]/(static)/blog/_components/TiptapRenderer";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import JsonLd from "@web/src/components/JsonLd";
import { permanentRedirect } from "@web/src/i18n/navigation";
import { routing } from "@web/src/i18n/routing";
import { getAuthorBySlug, getAuthors } from "@web/src/lib/api/public-content";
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
import { getAllBlogPosts, isoDate, sortPostsByDate } from "../../blog/_utils";

const POSTS_PER_PAGE = 15;

export const revalidate = 86400;
export const dynamicParams = true;

// Which network an author URL points at, so the right icon renders next to it.
const PLATFORM_BY_HOSTNAME: Record<
  string,
  { label: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  "linkedin.com": { label: "LinkedIn", Icon: FaLinkedin },
  "twitter.com": { label: "X (Twitter)", Icon: FaXTwitter },
  "x.com": { label: "X (Twitter)", Icon: FaXTwitter },
  "instagram.com": { label: "Instagram", Icon: FaInstagram },
  "github.com": { label: "GitHub", Icon: FaGithub },
  "youtube.com": { label: "YouTube", Icon: FaYoutube },
  "tiktok.com": { label: "TikTok", Icon: FaTiktok },
  "roblox.com": { label: "Roblox", Icon: SiRoblox },
};

/**
 * The editor's own label wins; when it is blank the network is derived from the hostname, which
 * is how every link migrated from the old unlabelled list still shows the right icon.
 *
 * A malformed URL an editor pasted must not take the page down, so it falls back to the generic
 * website icon rather than throwing out of the URL constructor.
 */
function socialPlatform(link: AuthorSocialLinkDto) {
  const fallback = { label: "Website", Icon: FiGlobe };

  try {
    const hostname = new URL(link.url).hostname.replace(/^www\./, "");
    const derived = PLATFORM_BY_HOSTNAME[hostname] ?? fallback;
    return link.label ? { ...derived, label: link.label } : derived;
  } catch {
    return link.label ? { ...fallback, label: link.label } : fallback;
  }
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

  const [t, tPagination] = await Promise.all([
    getTranslations({ locale, namespace: "PAGES.BLOG_AUTHOR.METADATA" }),
    getTranslations({ locale, namespace: "COMMON.PAGINATION" }),
  ]);

  const author = await getAuthorBySlug(authorSlug);

  if (!author)
    return {
      title: t("AUTHOR_NOT_FOUND_TITLE"),
      description: t("AUTHOR_NOT_FOUND_DESCRIPTION"),
      robots: { index: false, follow: false },
    };

  const baseTitle = t("TITLE", { name: author.name });
  const title =
    currentPage > 1
      ? tPagination("PAGED_TITLE", { title: baseTitle, page: currentPage })
      : baseTitle;
  const description = t("DESCRIPTION", { name: author.name });
  const canonicalUrl = generateCanonicalUrl(
    `/author/${authorSlug}`,
    locale,
    routing.defaultLocale,
    currentPage,
  );
  const languages = generateHreflangAlternates(
    `/author/${authorSlug}`,
    routing.locales,
    routing.defaultLocale,
    currentPage,
  );

  return {
    title,
    description,
    robots: { index: true, follow: true },
    alternates: { canonical: canonicalUrl, languages },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: env.NEXT_PUBLIC_SITE_NAME,
      type: "profile",
      images: author.avatarUrl
        ? [
            {
              url: author.avatarUrl,
              alt: author.name,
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
      images: author.avatarUrl ? [author.avatarUrl] : [],
      creator: env.NEXT_PUBLIC_SITE_X,
    },
  };
}

export async function generateStaticParams() {
  try {
    const authors = (await getAuthors()) ?? [];
    return routing.locales.flatMap((locale) =>
      authors.map(({ slug }) => ({ locale, authorSlug: slug })),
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

  const author = await getAuthorBySlug(authorSlug);

  if (!author) return permanentRedirect({ href: "/blog", locale });

  // Doubles as the "is there a bio?" test: an empty Tiptap doc still has a paragraph node, so
  // checking the document itself would render an empty block.
  const bioText = author.bio
    ? tiptapToPlainText(author.bio as TiptapNode).trim()
    : "";

  // Posts for this locale only — when the author has none here yet, the grid
  // falls back to the empty state rather than redirecting away.
  const allPosts = await getAllBlogPosts(locale);
  const authorPosts = allPosts.filter(
    (post) => post.author.slug === author.slug,
  );

  // Sort newest first
  const sortedPosts = sortPostsByDate(authorPosts);

  const totalPosts = sortedPosts.length;
  const totalPages = Math.max(1, Math.ceil(totalPosts / POSTS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * POSTS_PER_PAGE;
  const pagePosts = sortedPosts.slice(pageStart, pageStart + POSTS_PER_PAGE);

  const localePrefix = locale === routing.defaultLocale ? "" : `${locale}/`;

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
    name: author.name,
    url: authorUrl,
    ...(author.title && { jobTitle: author.title }),
    // Schema.org wants plain prose, so the rich-text bio is flattened rather than serialised.
    ...(bioText && { description: bioText }),
    ...(author.avatarUrl && {
      image: {
        "@type": "ImageObject",
        url: author.avatarUrl,
      },
    }),
    ...(author.socialLinks.length && {
      sameAs: author.socialLinks.map((link) => link.url),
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
                {author.avatarUrl ? (
                  <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-accent/30">
                    <Image
                      alt={author.name}
                      className="object-cover w-full h-full"
                      height={112}
                      src={author.avatarUrl}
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

                {author.socialLinks.length > 0 && (
                  <div className="flex gap-2">
                    {author.socialLinks.map((link) => {
                      const { label, Icon } = socialPlatform(link);

                      return (
                        <a
                          key={link.url}
                          href={link.url}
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
                {author.title && (
                  <p className="text-white/60 text-sm mb-3">{author.title}</p>
                )}
                {bioText && (
                  <div className="text-white/70 text-sm leading-relaxed [&_p]:my-2">
                    <TiptapRenderer doc={author.bio} />
                  </div>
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
              {pagePosts.map((post) => (
                <BlogPostCard
                  key={post.id}
                  href={`/${localePrefix}blog/${post.slug}`}
                  title={post.title}
                  description={post.excerpt}
                  imageUrl={post.featuredImageUrl}
                  imageAlt={post.featuredImageAlt || post.title}
                  imageContainerClass="aspect-video"
                  date={isoDate(post.publishedAt)}
                  locale={locale}
                />
              ))}
            </div>
          ) : (
            <NoPostsEmptyState
              message={tAuthorPage("NO_POSTS.MESSAGE")}
              backLabel={tAuthorPage("NO_POSTS.BACK_TO_BLOG_LINK")}
              backHref="/blog"
            />
          )}

          <BlogPagination
            page={safePage}
            totalPages={totalPages}
            basePath={`/${localePrefix}author/${authorSlug}`}
          />
        </div>
      </div>
    </div>
  );
}
