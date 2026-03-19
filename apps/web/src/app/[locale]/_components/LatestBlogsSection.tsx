import { getAllBlogPosts } from "@web/src/app/[locale]/(static)/blog/_utils";
import { Link } from "@web/src/i18n/navigation";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import LatestBlogsSectionArrows from "./LatestBlogsSectionArrows";

const CAROUSEL_ID = "latest-blogs-carousel";

export default async function LatestBlogsSection() {
  const locale = await getLocale();

  const allPosts = await getAllBlogPosts(locale, false);

  const latestPosts = [...allPosts]
    .sort((a, b) => {
      const dateA = a?.sys?.firstPublishedAt
        ? new Date(a.sys.firstPublishedAt).getTime()
        : 0;
      const dateB = b?.sys?.firstPublishedAt
        ? new Date(b.sys.firstPublishedAt).getTime()
        : 0;
      return dateB - dateA;
    })
    .slice(0, 9);

  if (latestPosts.length === 0) return null;

  const t = await getTranslations("PAGES.HOME_PAGE.LATEST_BLOGS_SECTION");

  return (
    <section className="h-fit w-full px-9 sm:px-16 xl:px-56 2xl:px-72 relative">
      {/* Header row: centered title, arrows pinned right */}
      <div className="relative flex items-center justify-center mb-8">
        <div className="text-center">
          <h2 className="font-semibold text-2xl lg:text-3xl">
            {t.rich("HEADING", {
              accent: (chunks) => <span className="text-accent">{chunks}</span>,
            })}
          </h2>
          <p className="text-white/50 text-sm mt-1">{t("SUBTITLE")}</p>
        </div>
        <div className="absolute right-0 top-0">
          <LatestBlogsSectionArrows containerId={CAROUSEL_ID} />
        </div>
      </div>

      {/* Carousel — breaks out of section padding via negative margins,
          then re-adds a small inner margin so cards don't touch the edges */}
      <div className="-mx-9 sm:-mx-16 xl:-mx-56 2xl:-mx-72">
        <div id={CAROUSEL_ID} className="overflow-x-auto no-scrollbar pb-2">
          <div className="flex gap-5 px-9 sm:px-16 xl:px-20 2xl:px-24">
            {latestPosts
              .filter(
                (post): post is typeof post & { slug: string; title: string } =>
                  Boolean(post?.sys?.id && post.title && post.slug),
              )
              .map((post) => {
                return (
                  <Link
                    key={post.sys.id}
                    href={{
                      pathname: "/blog/[slug]",
                      params: { slug: post.slug },
                    }}
                    className="block group shrink-0 w-[300px] sm:w-[340px]"
                  >
                    <article className="transition-transform duration-300 group-hover:-translate-y-1">
                      {/* Image */}
                      <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-white/10 group-hover:border-primary-500/30 transition-colors duration-300 mb-4 bg-white/5">
                        {post.image?.url ? (
                          <Image
                            fill
                            alt={post.image.title || post.title}
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                            sizes="340px"
                            src={post.image.url}
                          />
                        ) : (
                          <div className="absolute inset-0 bg-white/5" />
                        )}
                      </div>

                      {/* Meta: date • author */}
                      <div className="flex items-center gap-1.5 text-xs text-white/40 mb-2">
                        {post.sys.firstPublishedAt && (
                          <time dateTime={String(post.sys.firstPublishedAt)}>
                            {new Date(
                              post.sys.firstPublishedAt,
                            ).toLocaleDateString(locale, {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })}
                          </time>
                        )}
                        {post.sys.firstPublishedAt && post.author?.name && (
                          <span className="text-white/20">•</span>
                        )}
                        {post.author?.name && <span>{post.author.name}</span>}
                      </div>

                      {/* Title */}
                      <h3 className="font-bold text-white text-sm leading-snug line-clamp-2 group-hover:text-primary-400 transition-colors duration-300 mb-2">
                        {post.title}
                      </h3>

                      {/* Description */}
                      {post.description && (
                        <p className="text-white/40 text-xs leading-relaxed line-clamp-2">
                          {post.description}
                        </p>
                      )}
                    </article>
                  </Link>
                );
              })}
          </div>
        </div>
      </div>

      {/* View All */}
      <div className="flex justify-center mt-8">
        <Link
          href="/blog"
          className="group flex items-center gap-2 px-6 py-2.5 rounded-lg border border-white/10 text-white/60 hover:text-white hover:border-white/20 transition-all duration-300 text-sm font-medium"
        >
          {t("VIEW_ALL")}
          <svg
            className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <title>Arrow right</title>
            <path
              d="M14 5l7 7m0 0l-7 7m7-7H3"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
            />
          </svg>
        </Link>
      </div>
    </section>
  );
}
