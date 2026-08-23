import env from "@web/env.mts";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import JsonLd from "@web/src/components/JsonLd";
import { routing } from "@web/src/i18n/routing";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import generateSEO, {
  generateBreadcrumbListSchema,
  generateCanonicalUrl,
  generateHreflangAlternates,
} from "@web/src/utils/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import BlogPagination from "./_components/BlogPagination";
import BlogPostCard from "./_components/BlogPostCard";
import BlogSearch, { type SearchablePost } from "./_components/BlogSearch";
import BlogTags, { type BlogTagLink } from "./_components/BlogTags";
import BrowseByGame, {
  type BrowseByGameGroup,
  type BrowseByGamePost,
} from "./_components/BrowseByGame";
import FeaturedCarousel, {
  type FeaturedCarouselItem,
} from "./_components/FeaturedCarousel";
import {
  getAllBlogPosts,
  getAllCategories,
  getAllTags,
  getAuthorHref,
  getFeaturedPosts,
  sortPostsByDate,
} from "./_utils";
import { parsePage } from "./_utils/pagination";
import { buildSearchHaystack, matchesSearch } from "./_utils/search";
import type { BlogCollectionItem, FeaturedBlogItem } from "./_utils/types";

const POSTS_PER_PAGE = 12;
const FEATURED_LIMIT = 10;
const POSTS_PER_GAME = 3;

// The category field is a union; narrow to the entries that carry a usable slug.
function postCategory(post: BlogCollectionItem) {
  const category = post.category;
  if (category && "slug" in category && category.slug) {
    return { slug: category.slug, title: category.title ?? category.slug };
  }
  return null;
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/[locale]/blog">): Promise<Metadata> {
  const { locale } = await params;
  const { page: pageParam } = await searchParams;
  const currentPage = parsePage(pageParam);

  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);

  const [t, tPagination] = await Promise.all([
    getTranslations({ locale, namespace: "PAGES.BLOG_INDEX.METADATA" }),
    getTranslations({ locale, namespace: "COMMON.PAGINATION" }),
  ]);
  const posts = await getAllBlogPosts(locale, false);
  const latestPost = posts[0];

  const baseTitle = t("DEFAULT_TITLE");
  const title =
    currentPage > 1
      ? tPagination("PAGED_TITLE", { title: baseTitle, page: currentPage })
      : baseTitle;
  const description = t("DESCRIPTION");
  const canonicalUrl = generateCanonicalUrl(
    "/blog",
    locale,
    routing.defaultLocale,
    currentPage,
  );

  // Get the OG image from the latest post or fallback
  const ogImage =
    latestPost?.image?.url || `${env.NEXT_PUBLIC_SITE_DOMAIN}/images/og.jpg`;

  const languages = generateHreflangAlternates(
    "/blog",
    routing.locales,
    routing.defaultLocale,
    currentPage,
  );

  return {
    ...generateSEO({
      title,
      description,
    }),
    robots: { index: true, follow: true },
    alternates: {
      canonical: canonicalUrl,
      languages,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: env.NEXT_PUBLIC_SITE_NAME,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: t("OG_IMAGE_ALT"),
        },
      ],
      locale,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
      creator: env.NEXT_PUBLIC_SITE_X,
    },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const revalidate = 86400;

export default async function BlogIndexPage({
  params,
  searchParams,
}: PageProps<"/[locale]/blog">) {
  const { locale } = await params;
  const { page: pageParam, q: qParam } = await searchParams;
  const currentPage = parsePage(pageParam);
  const query = (typeof qParam === "string" ? qParam : "").trim();
  const isSearching = query.length > 0;

  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);

  const tBlog = await getTranslations("PAGES.BLOG_INDEX");
  const tCommon = await getTranslations("COMMON");

  // Get all posts + categories + tags + the curated featured list (static, no preview mode)
  const [allPosts, categories, tags, featuredPosts] = await Promise.all([
    getAllBlogPosts(locale, false),
    getAllCategories(locale),
    getAllTags(locale),
    getFeaturedPosts(locale, FEATURED_LIMIT),
  ]);

  const sortedPosts = sortPostsByDate(allPosts as BlogCollectionItem[]).filter(
    (post) => post?.sys?.id && post.title && post.slug,
  );

  // Search matches title, description and category name. The same haystack is
  // shipped to the typeahead so suggestions and results never disagree.
  const postHaystack = (post: BlogCollectionItem) =>
    buildSearchHaystack([
      post.title,
      post.description,
      postCategory(post)?.title,
    ]);

  const gridSource = isSearching
    ? sortedPosts.filter((post) => matchesSearch(postHaystack(post), query))
    : sortedPosts;

  const totalPosts = gridSource.length;
  const totalPages = Math.max(1, Math.ceil(totalPosts / POSTS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const isFirstPage = safePage === 1;

  const localePrefix = locale === routing.defaultLocale ? "" : `${locale}/`;
  const postHref = (post: Pick<BlogCollectionItem, "slug">) =>
    `/${localePrefix}blog/${post.slug}`;

  // Featured carousel (page 1, non-search only) — the Featured Articles entry for
  // this locale, in the order the editor arranged it. Locales without an entry
  // fall back to the newest posts.
  const featuredSource: FeaturedBlogItem[] = featuredPosts.length
    ? featuredPosts
    : sortedPosts.slice(0, FEATURED_LIMIT);

  const featuredItems: FeaturedCarouselItem[] =
    !isSearching && isFirstPage
      ? featuredSource.map((post) => ({
          id: post.sys.id,
          href: postHref(post),
          title: post.title ?? "",
          description: post.description,
          imageUrl: post.image?.url,
          imageAlt: post.image?.title || post.title || "",
          date: post.sys.firstPublishedAt,
          authorName: post.author?.name,
          authorHref: getAuthorHref(post.author?.name, localePrefix),
        }))
      : [];

  // Browse by game — group posts by category, keep the icon + 3 most recent
  const iconBySlug = new Map(
    categories.map((c) => [c.slug, c.featureIcon?.url ?? null]),
  );
  const groupMap = new Map<
    string,
    { slug: string; title: string; posts: BlogCollectionItem[] }
  >();
  for (const post of sortedPosts) {
    const category = postCategory(post);
    if (!category) continue;
    const group = groupMap.get(category.slug);
    if (group) {
      group.posts.push(post);
    } else {
      groupMap.set(category.slug, {
        slug: category.slug,
        title: category.title,
        posts: [post],
      });
    }
  }
  const categoryHref = (slug: string) =>
    `/${localePrefix}blog/category/${slug}`;
  const groupsByPostCount = [...groupMap.values()].sort(
    (a, b) => b.posts.length - a.posts.length,
  );

  const gameGroups: BrowseByGameGroup[] =
    !isSearching && isFirstPage
      ? groupsByPostCount.map((group) => ({
          slug: group.slug,
          title: group.title,
          href: categoryHref(group.slug),
          iconUrl: iconBySlug.get(group.slug) ?? null,
          count: group.posts.length,
          posts: group.posts.slice(0, POSTS_PER_GAME).map(
            (post): BrowseByGamePost => ({
              id: post.sys.id,
              href: postHref(post),
              title: post.title ?? "",
              description: post.description,
              imageUrl: post.image?.url,
              imageAlt: post.image?.title || post.title || "",
              date: post.sys.firstPublishedAt,
              authorName: post.author?.name,
              authorHref: getAuthorHref(post.author?.name, localePrefix),
            }),
          ),
        }))
      : [];

  // Tags — every tag published for this locale, shown in the search band
  const tagLinks: BlogTagLink[] = tags.flatMap((tag) =>
    tag.title && tag.slug
      ? [
          {
            slug: tag.slug,
            title: tag.title,
            href: `/${localePrefix}blog/tag/${tag.slug}`,
          },
        ]
      : [],
  );

  // Lightweight list powering the search suggestions (all posts, not paginated)
  const searchablePosts: SearchablePost[] = sortedPosts.map((post) => ({
    id: post.sys.id,
    title: post.title ?? "",
    href: postHref(post),
    category: postCategory(post)?.title ?? null,
    imageUrl: post.image?.url ?? null,
    imageAlt: post.image?.title || post.title || "",
    search: postHaystack(post),
  }));

  // Latest / search results — paginated grid
  const pageStart = (safePage - 1) * POSTS_PER_PAGE;
  const gridPosts = gridSource.slice(pageStart, pageStart + POSTS_PER_PAGE);

  // Generate JSON-LD structured data
  const breadcrumbItems: BreadcrumbItem[] = [
    { label: tBlog("BREADCRUMBS.HOME"), href: "/" },
    { label: tBlog("BREADCRUMBS.BLOG"), href: "/blog" },
  ];
  const breadcrumbSchema = generateBreadcrumbListSchema(
    breadcrumbItems,
    locale,
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumbSchema,
      {
        "@type": "Blog",
        name: `${env.NEXT_PUBLIC_SITE_NAME} Blog`,
        url: generateCanonicalUrl("/blog", locale, routing.defaultLocale),
        inLanguage: locale,
        isPartOf: {
          "@type": "WebSite",
          name: env.NEXT_PUBLIC_SITE_NAME,
          url: env.NEXT_PUBLIC_SITE_DOMAIN,
        },
        blogPost: sortedPosts.map((post) => ({
          "@type": "BlogPosting",
          headline: post.title,
          datePublished: post.sys.firstPublishedAt,
          dateModified: post.sys.publishedAt ?? post.sys.firstPublishedAt,
          image: post.image?.url,
          url: generateCanonicalUrl(
            `/blog/${post.slug}`,
            locale,
            routing.defaultLocale,
          ),
          inLanguage: locale,
          ...(post.author && {
            author: {
              "@type": "Person",
              name: post.author.name,
              image: post.author.profileImage?.url,
            },
          }),
        })),
      },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <div className="relative min-h-screen py-24 mt-10 overflow-x-clip">
        <div className="container relative z-10 mx-auto px-4 sm:px-6">
          {/* Header section with enhanced visuals */}
          <div className="mb-8">
            <div className="w-full max-w-6xl mx-auto">
              <Breadcrumbs
                items={breadcrumbItems}
                locale={locale}
                renderSchema={false}
              />
            </div>
            <div className="max-w-4xl mx-auto text-center mt-4">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-center text-white mb-6 leading-tight">
                {tBlog("HEADINGS.MAIN_TITLE_PART_1")}{" "}
                <span className="text-accent">
                  {tBlog("HEADINGS.MAIN_TITLE_PART_2")}
                </span>
              </h1>
              <p className="text-lg md:text-xl text-center max-w-3xl mx-auto text-white/70 leading-relaxed">
                {tBlog("HEADINGS.MAIN_SUBTITLE")}
              </p>
            </div>
          </div>

          {allPosts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 bg-blueGrey/5 rounded-xl border border-blueGrey/10">
              <p className="text-xl text-white/70 mb-4">
                {tBlog("NO_POSTS.MESSAGE")}
              </p>
              <p className="text-accent-hover">
                {tBlog("NO_POSTS.CHECK_BACK")}
              </p>
            </div>
          ) : (
            <div className="flex flex-col space-y-20 max-w-6xl mx-auto">
              {/* Find an article + blog tags */}
              <section className="mx-auto w-full max-w-2xl">
                <BlogSearch posts={searchablePosts} initialQuery={query} />
                <BlogTags tags={tagLinks} label={tBlog("SEARCH.BROWSE_TAGS")} />
              </section>

              {/* Featured articles carousel — page 1, non-search only */}
              {featuredItems.length > 0 && (
                <FeaturedCarousel
                  items={featuredItems}
                  locale={locale}
                  heading={
                    <>
                      {tBlog("HEADINGS.FEATURED_TITLE_PART_1")}{" "}
                      <span className="text-accent">
                        {tBlog("HEADINGS.FEATURED_TITLE_PART_2")}
                      </span>
                    </>
                  }
                  previousLabel={tBlog("CAROUSEL.PREVIOUS")}
                  nextLabel={tBlog("CAROUSEL.NEXT")}
                />
              )}

              {/* Browse by game — page 1, non-search only */}
              {gameGroups.length > 0 && (
                <BrowseByGame
                  groups={gameGroups}
                  locale={locale}
                  heading={
                    <>
                      {tBlog("HEADINGS.BROWSE_TITLE_PART_1")}{" "}
                      <span className="text-accent">
                        {tBlog("HEADINGS.BROWSE_TITLE_PART_2")}
                      </span>
                    </>
                  }
                  articleCountLabel={(count) =>
                    tCommon("ARTICLE_COUNT", { count })
                  }
                />
              )}

              {/* Latest blogs / search results — paginated grid */}
              {(isSearching || gridPosts.length > 0) && (
                <section>
                  <h2 className="text-2xl sm:text-3xl font-bold text-white mb-8">
                    {isSearching ? (
                      <>
                        {tBlog("SEARCH.RESULTS_TITLE_PART_1")}{" "}
                        <span className="text-accent">
                          {tBlog("SEARCH.RESULTS_TITLE_PART_2")}
                        </span>
                      </>
                    ) : (
                      <>
                        {tBlog("HEADINGS.LATEST_TITLE_PART_1")}{" "}
                        <span className="text-accent">
                          {tBlog("HEADINGS.LATEST_TITLE_PART_2")}
                        </span>
                      </>
                    )}
                  </h2>
                  {gridPosts.length > 0 ? (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {gridPosts.map((post) => (
                          <BlogPostCard
                            key={post.sys.id}
                            href={postHref(post)}
                            title={post.title}
                            description={post.description}
                            imageUrl={post.image?.url}
                            imageAlt={post.image?.title || post.title || ""}
                            date={post.sys.firstPublishedAt}
                            authorName={post.author?.name}
                            authorHref={getAuthorHref(
                              post.author?.name,
                              localePrefix,
                            )}
                            locale={locale}
                          />
                        ))}
                      </div>
                      <BlogPagination
                        page={safePage}
                        totalPages={totalPages}
                        basePath={`/${localePrefix}blog`}
                        query={isSearching ? query : undefined}
                      />
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-16 bg-blueGrey/5 rounded-xl border border-blueGrey/10">
                      <p className="text-lg text-white/70">
                        {tBlog("SEARCH.NO_RESULTS", { query })}
                      </p>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
