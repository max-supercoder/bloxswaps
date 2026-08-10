import { toHreflang } from "@bloxswaps/common";
import type { Href } from "@web/data/Navigation";
import env from "@web/env.mts";
import { ContentfulRichText } from "@web/src/app/[locale]/(static)/blog/_components/RichText";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import GooglePreferredSourceButton from "@web/src/components/GooglePreferredSourceButton";
import JsonLd from "@web/src/components/JsonLd";
import { redirect } from "@web/src/i18n/navigation";
import { routing } from "@web/src/i18n/routing";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import {
  generateBreadcrumbListSchema,
  generateFaqPageSchema,
} from "@web/src/utils/seo";
import type { Metadata, Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import AlsoRead from "../_components/AlsoRead";
import ArticleCta from "../_components/ArticleCta";
import { ArticleFeedback } from "../_components/ArticleFeedback";
import { ArticleSidebar } from "../_components/ArticleSidebar";
import { ArticleSummary } from "../_components/ArticleSummary";
import { ArticleToc } from "../_components/ArticleToc";
import BlogAlternatesSetter from "../_components/BlogAlternatesSetter";
import { BlogFAQ, FAQ_HEADING_ID } from "../_components/BlogFAQ";
import { PublishedDate } from "../_components/PublishedDate";
import {
  authorNameToSlug,
  getAllBlogPosts,
  getArticleCta,
  getBlogPost,
  getFaqItems,
  getPostTags,
  getRelatedPosts,
} from "../_utils";
import {
  createHeadingIdAllocator,
  documentToPlainText,
  extractHeadings,
} from "../_utils/blog-renderer";
import type { ResolvedPostTag } from "../_utils/types";

export const revalidate = 86400;
export const dynamicParams = true;

const SUMMARY_HEADING_ID = "quick-summary";
const ARTICLE_BODY_ID = "article-body";

function ArticleTags({
  tags,
  localePrefix,
  label,
}: {
  tags: ResolvedPostTag[];
  localePrefix: string;
  label: string;
}) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <li key={tag.sys.id}>
            <Link
              className="inline-flex items-center gap-0.5 rounded-full bg-[#131521] px-3.5 py-1.5 text-sm font-medium text-foreground/70 transition-colors duration-200 hover:bg-surface-secondary hover:text-foreground"
              href={`/${localePrefix}blog/tag/${tag.slug}` as Route}
            >
              <span className="text-foreground/30">#</span>
              {tag.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function AuthorAvatar({
  name,
  imageUrl,
}: {
  name: string;
  imageUrl?: string | null;
}) {
  if (imageUrl) {
    return (
      <Image
        alt={name}
        className="size-10 shrink-0 rounded-full object-cover"
        height={40}
        src={imageUrl}
        width={40}
      />
    );
  }

  return (
    <span
      aria-hidden
      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent-soft-foreground"
    >
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join("")
        .toUpperCase()}
    </span>
  );
}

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
  const url = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${locale === "en" ? "" : `${locale}/`}blog/${encodeURIComponent(slug)}`;
  const imageUrl = post.image?.url;
  const publishedTime = post.sys.firstPublishedAt;
  const authorName = post.author?.name;

  // Build hreflang alternates from Contentful alternates field
  const languages: Record<string, string> = { [toHreflang(locale)]: url };
  const alternates = post.alternatesCollection?.items;
  if (alternates) {
    for (const alt of alternates) {
      const altLocale = alt?.language?.code;
      if (!alt?.slug || !altLocale) continue;
      const altUrl = `${env.NEXT_PUBLIC_SITE_DOMAIN}/${altLocale === "en" ? "" : `${altLocale}/`}blog/${encodeURIComponent(alt.slug)}`;
      languages[toHreflang(altLocale)] = altUrl;
    }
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
  try {
    const staticParams: Array<{ slug: string; locale: string }> = [];
    for (const locale of routing.locales) {
      const allPosts = await getAllBlogPosts(locale, false);
      for (const item of allPosts) {
        if (item?.slug) staticParams.push({ slug: item.slug, locale });
      }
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

  const post = await getBlogPost(slug, locale, false);

  if (!post) {
    return redirect({ href: "/blog", locale });
  }

  const localePrefix = locale === routing.defaultLocale ? "" : `${locale}/`;
  const { title, sys, image, body, author, category, description, summary } =
    post;
  const categorySlug = category && "slug" in category ? category.slug : null;
  // Cover art has text baked in — the box follows the asset's ratio so object-cover never crops it
  const coverAspectRatio =
    image?.width && image?.height
      ? `${image.width} / ${image.height}`
      : "16 / 9";

  const relatedPosts = categorySlug
    ? await getRelatedPosts(categorySlug, slug, locale, false)
    : [];

  const tContent = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_POST.CONTENT",
  });
  const tBreadcrumbs = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_POST.BREADCRUMBS",
  });
  const tAlsoRead = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_POST.ALSO_READ",
  });

  const postTags = getPostTags(post);
  // Optional — only rendered when an editor embeds a Cta entry in the body
  const articleCta = getArticleCta(post);

  // One allocator per page, consumed in render order, so no two anchors collide
  const allocateHeadingId = createHeadingIdAllocator([
    SUMMARY_HEADING_ID,
    FAQ_HEADING_ID,
  ]);
  const bodyHeadings = body?.json
    ? extractHeadings(body.json, allocateHeadingId)
    : null;
  const faqEntries = getFaqItems(post).map((item) => ({
    ...item,
    headingId: allocateHeadingId(item.question),
  }));

  const headings = [
    ...(summary
      ? [
          {
            id: SUMMARY_HEADING_ID,
            text: tContent("SUMMARY_LABEL"),
            level: 2,
          },
        ]
      : []),
    ...(bodyHeadings?.headings ?? []),
    ...(faqEntries.length
      ? [
          {
            id: FAQ_HEADING_ID,
            // The heading accents its last words; the contents list wants them plain
            text: tContent.markup("FAQ_TITLE", { accent: (chunks) => chunks }),
            level: 2,
          },
          ...faqEntries.map((item) => ({
            id: item.headingId,
            text: item.question,
            level: 3,
          })),
        ]
      : []),
  ];

  const breadcrumbItems: BreadcrumbItem[] = [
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
    {
      label: title || tBreadcrumbs("UNTITLED_POST"),
      href: `/blog/${slug}` as Href,
    },
  ].map((item) => ({
    ...item,
    label: item.label || tBreadcrumbs("UNTITLED_POST"),
  }));

  const breadcrumbSchema = generateBreadcrumbListSchema(
    breadcrumbItems,
    locale,
  );

  const blogPostingSchema = {
    "@context": "https://schema.org", // Context might be redundant if part of a graph, but good for standalone
    "@type": "BlogPosting",
    headline: title,
    image: image?.url ? [image.url] : [],
    datePublished: sys.firstPublishedAt,
    ...(sys.publishedAt &&
      sys.publishedAt !== sys.firstPublishedAt && {
        dateModified: sys.publishedAt,
      }),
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
      "@id": `${env.NEXT_PUBLIC_SITE_DOMAIN}/${locale === "en" ? "" : `${locale}/`}blog/${encodeURIComponent(slug)}`,
    },
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      blogPostingSchema,
      breadcrumbSchema,
      ...(faqEntries.length
        ? [
            generateFaqPageSchema(
              faqEntries.map(({ question, answer }) => ({
                question,
                answer: documentToPlainText(answer.json),
              })),
            ),
          ]
        : []),
    ],
  };

  const blogArticleBody = body?.json && (
    <ContentfulRichText
      headingIds={bodyHeadings?.idByNode}
      json={body.json}
      links={body.links}
    />
  );

  const blogAlsoReadBlock = relatedPosts.length > 0 && (
    <AlsoRead
      categorySlug={categorySlug}
      locale={locale}
      localePrefix={localePrefix}
      nextLabel={tAlsoRead("NEXT")}
      posts={relatedPosts}
      previousLabel={tAlsoRead("PREVIOUS")}
      title={tAlsoRead("TITLE")}
      viewMoreLabel={tAlsoRead("VIEW_MORE")}
    />
  );

  return (
    <div className="min-h-screen mt-10 pb-24">
      <div className="relative mx-auto w-full max-w-3xl px-4 sm:px-6 xl:max-w-352">
        <div className="absolute inset-0 bg-custom-radial opacity-10 pointer-events-none" />

        {/* Structured Data */}
        <JsonLd data={jsonLd} />
        <BlogAlternatesSetter
          alternates={Object.fromEntries([
            [locale, slug],
            ...(post.alternatesCollection?.items ?? [])
              .filter(
                (a): a is NonNullable<typeof a> =>
                  !!a?.slug && !!a.language?.code,
              )
              .map((a) => [a.language?.code, a.slug]),
          ])}
        />

        <div className="relative z-10 xl:grid xl:grid-cols-[minmax(0,1fr)_23rem] xl:gap-x-20">
          <article className="min-w-0" id={ARTICLE_BODY_ID}>
            <Breadcrumbs
              items={breadcrumbItems}
              locale={locale}
              renderSchema={false}
            />

            <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
              {category && "title" in category && category.slug && (
                <Link
                  className="rounded-md bg-accent-soft/20 px-3 py-1.5 font-semibold text-accent-hover transition-colors duration-200 hover:bg-accent-soft/50"
                  href={
                    `/${localePrefix}blog/category/${category.slug}` as Route
                  }
                >
                  {category.title}
                </Link>
              )}
              {postTags.map((tag) => (
                <Link
                  key={tag.sys.id}
                  className="rounded-md bg-[#131521] px-3 py-1.5 font-medium text-muted transition-colors duration-200 hover:bg-surface-secondary hover:text-foreground"
                  href={`/${localePrefix}blog/tag/${tag.slug}` as Route}
                >
                  {tag.title}
                </Link>
              ))}
            </div>

            <h1 className="mt-5 text-balance font-semibold text-[clamp(2rem,1.3rem+2.4vw,3.25rem)] leading-[1.05] tracking-[-0.02em] text-foreground">
              {title}
            </h1>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
              {author?.name ? (
                <Link
                  className="group flex items-center gap-3"
                  href={`/${localePrefix}author/${authorNameToSlug(author.name)}`}
                >
                  <AuthorAvatar
                    imageUrl={author.profileImage?.url}
                    name={author.name}
                  />
                  <span className="text-sm">
                    <span className="block font-semibold text-foreground transition-colors duration-200 group-hover:text-accent-hover">
                      {author.name}
                    </span>
                    <PublishedDate
                      className="block text-muted"
                      date={sys.firstPublishedAt}
                      locale={locale}
                      month="long"
                    />
                  </span>
                </Link>
              ) : (
                <span className="text-sm">
                  <PublishedDate
                    className="block text-muted"
                    date={sys.firstPublishedAt}
                    locale={locale}
                    month="long"
                  />
                </span>
              )}

              <div className="sm:ms-auto">
                <GooglePreferredSourceButton />
              </div>
            </div>

            {image?.url && (
              <div
                className="relative mt-9 w-full overflow-hidden rounded-xl border border-border"
                style={{ aspectRatio: coverAspectRatio }}
              >
                <Image
                  fill
                  alt={
                    image.title || title || tContent("DEFAULT_COVER_IMAGE_ALT")
                  }
                  className="object-cover"
                  loading="eager"
                  sizes="(min-width: 1280px) 912px, (min-width: 768px) 720px, 100vw"
                  src={image.url}
                />
              </div>
            )}

            {summary && (
              <ArticleSummary
                headingId={SUMMARY_HEADING_ID}
                label={tContent("SUMMARY_LABEL")}
                text={summary}
              />
            )}

            <div className="mt-10 [&>*:first-child]:mt-0">
              {blogArticleBody}
            </div>

            {faqEntries.length > 0 && (
              <BlogFAQ
                items={faqEntries}
                rtl={locale === "ar"}
                title={tContent.rich("FAQ_TITLE", {
                  accent: (chunks) => (
                    <span className="text-accent">{chunks}</span>
                  ),
                })}
              />
            )}

            <footer className="mt-14 space-y-7 border-t border-separator pt-9">
              {postTags.length > 0 && (
                <ArticleTags
                  label={tContent("TAGS_LABEL")}
                  localePrefix={localePrefix}
                  tags={postTags}
                />
              )}
              <ArticleFeedback slug={slug} />
            </footer>
          </article>

          <ArticleSidebar articleId={ARTICLE_BODY_ID}>
            <ArticleToc articleId={ARTICLE_BODY_ID} headings={headings} />
            {articleCta && (
              <ArticleCta
                cta={articleCta}
                fallbackImageUrl={
                  category && "featuredImage" in category
                    ? category.featuredImage?.url
                    : null
                }
                localePrefix={localePrefix}
              />
            )}
            {blogAlsoReadBlock}
          </ArticleSidebar>
        </div>
      </div>
    </div>
  );
}
