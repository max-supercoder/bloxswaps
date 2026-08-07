import { toHreflang } from "@bloxswaps/common";
import type { Href } from "@web/data/Navigation";
import env from "@web/env.mts";
import { ContentfulRichText } from "@web/src/app/[locale]/(static)/blog/_components/RichText";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import JsonLd from "@web/src/components/JsonLd";
import { redirect } from "@web/src/i18n/navigation";
import { routing } from "@web/src/i18n/routing";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import {
  generateBreadcrumbListSchema,
  generateFaqPageSchema,
} from "@web/src/utils/seo";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import AlsoRead from "../_components/AlsoRead";
import BlogAlternatesSetter from "../_components/BlogAlternatesSetter";
import { BlogFAQ, FAQ_HEADING_ID } from "../_components/BlogFAQ";
import GooglePreferredSource from "../_components/GooglePreferredSource";
import {
  authorNameToSlug,
  getAllBlogPosts,
  getBlogPost,
  getFaqItems,
  getPostTags,
  getRelatedPosts,
} from "../_utils";
import {
  documentToPlainText,
  extractHeadings,
  isRTL,
  richTextOptions,
  TableOfContents,
} from "../_utils/BlogRenderer";
import type { ResolvedPostTag } from "../_utils/types";

export const revalidate = 86400;
export const dynamicParams = true;

// Anchor for the summary heading
const SUMMARY_HEADING_ID = "quick-summary";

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
    <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-border pt-6">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-white/40">
        {label}
      </h2>
      <ul className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <li key={tag.sys.id}>
            <Link
              className="inline-flex items-center gap-0.5 rounded-md bg-surface-secondary px-3 py-2 text-sm font-medium text-white/70 transition-colors hover:bg-surface-tertiary hover:text-white"
              href={`/${localePrefix}blog/tag/${tag.slug}`}
            >
              <span className="text-white/30">#</span>
              {tag.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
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
  const tToc = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_POST.TABLE_OF_CONTENTS",
  });
  const tAlsoRead = await getTranslations({
    locale,
    namespace: "PAGES.BLOG_POST.ALSO_READ",
  });

  const faqItems = getFaqItems(post);
  const postTags = getPostTags(post);

  const headings = [
    ...(summary
      ? [{ id: SUMMARY_HEADING_ID, text: tContent("SUMMARY_LABEL"), level: 2 }]
      : []),
    ...(body?.json ? extractHeadings(body.json) : []),
    ...(faqItems.length
      ? [
          {
            id: FAQ_HEADING_ID,
            // The heading accents its last words; the contents list wants them plain
            text: tContent.markup("FAQ_TITLE", { accent: (chunks) => chunks }),
            level: 2,
          },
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
      ...(faqItems.length
        ? [
            generateFaqPageSchema(
              faqItems.map(({ question, answer }) => ({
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
      json={body.json}
      links={{
        assets: {
          block:
            body.links?.assets?.block
              ?.filter(
                (b): b is NonNullable<typeof b> =>
                  !!b && !!b.url && typeof b.url === "string",
              )
              .map((b) => ({
                __typename: b.__typename,
                // biome-ignore lint/style/noNonNullAssertion: <we know it's not null here>
                url: b.url!,
                title: b.title ?? undefined,
                description: b.description ?? undefined,
                width: b.width ?? undefined,
                height: b.height ?? undefined,
                sys: b.sys,
              })) || [],
        },
        entries: {
          block:
            body.links?.entries?.block
              ?.filter(
                (e): e is NonNullable<typeof e> =>
                  !!e && !!e.sys && !!e.__typename,
              )
              .map((e) => ({
                __typename: e.__typename,
                sys: e.sys,
                ...(e.__typename === "Cta" && "url" in e && "content" in e
                  ? {
                      url: e.url ?? undefined,
                      content: e.content ?? undefined,
                    }
                  : {}),
              })) || [],
          inline:
            body.links?.entries?.inline
              ?.filter(
                (e): e is NonNullable<typeof e> =>
                  !!e && !!e.sys && !!e.__typename,
              )
              .map((e) => ({
                __typename: e.__typename,
                sys: e.sys,
                ...(e.__typename === "Cta" && "url" in e && "content" in e
                  ? {
                      url: e.url ?? undefined,
                      content: e.content ?? undefined,
                    }
                  : {}),
              })) || [],
        },
      }}
      options={richTextOptions}
    />
  );

  const blogTocBlock = headings.length > 0 && (
    <TableOfContents headings={headings} translations={tToc} />
  );

  const blogAlsoReadBlock = relatedPosts.length > 0 && (
    <AlsoRead
      categorySlug={categorySlug}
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

          {image?.url && (
            <div
              className="relative w-full mb-8 rounded-xl overflow-hidden"
              style={{ aspectRatio: coverAspectRatio }}
            >
              <Image
                fill
                alt={
                  image.title || title || tContent("DEFAULT_COVER_IMAGE_ALT")
                }
                className="object-cover"
                loading="eager"
                src={image.url}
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
                  {author?.profileImage && (
                    <div className="flex items-center mr-6 mb-2">
                      <Link
                        className="flex items-center group/author"
                        href={`/${locale === "en" ? "" : `${locale}/`}author/${authorNameToSlug(author.name ?? "")}`}
                      >
                        <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-accent/30 mr-3 shrink-0">
                          <Image
                            alt={
                              author.name ||
                              tContent("DEFAULT_AUTHOR_IMAGE_ALT")
                            }
                            className="object-cover w-full h-full"
                            height={40}
                            src={author.profileImage.url || ""}
                            width={40}
                          />
                        </div>
                        {author?.name && (
                          <div>
                            <p className="font-medium text-white/80 group-hover/author:text-accent-hover transition-colors duration-200">
                              {tContent("BY_AUTHOR_PREFIX")}
                              {author.name}
                            </p>
                          </div>
                        )}
                      </Link>
                    </div>
                  )}

                  {sys.firstPublishedAt && (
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
                        dateTime={sys.firstPublishedAt}
                      >
                        {new Date(sys.firstPublishedAt).toLocaleDateString(
                          locale,
                          {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                          },
                        )}
                      </time>
                    </p>
                  )}

                  <GooglePreferredSource />
                </div>

                {summary && (
                  <div className="mb-8 rounded-e-lg border-s-4 border-accent bg-blueGrey/10 p-5">
                    <h2
                      className="mb-2 scroll-mt-24 text-xs font-semibold uppercase tracking-wider text-accent"
                      id={SUMMARY_HEADING_ID}
                    >
                      {tContent("SUMMARY_LABEL")}
                    </h2>
                    <p className="text-base leading-relaxed text-white/85 md:text-lg">
                      {summary}
                    </p>
                  </div>
                )}

                <div className="prose-lg max-w-none">{blogArticleBody}</div>

                {postTags.length > 0 && (
                  <ArticleTags
                    label={tContent("TAGS_LABEL")}
                    localePrefix={localePrefix}
                    tags={postTags}
                  />
                )}
              </div>
            </div>
          </article>

          {/* Related posts rail */}
          <aside className="xl:sticky xl:top-18 xl:self-start xl:max-h-[calc(100vh-5rem)] xl:overflow-y-auto xl:will-change-transform">
            {blogAlsoReadBlock}
          </aside>
        </div>

        {faqItems.length > 0 && (
          <BlogFAQ
            items={faqItems}
            rtl={isRTL(locale)}
            title={tContent.rich("FAQ_TITLE", {
              accent: (chunks) => <span className="text-accent">{chunks}</span>,
            })}
          />
        )}
      </div>
    </div>
  );
}
