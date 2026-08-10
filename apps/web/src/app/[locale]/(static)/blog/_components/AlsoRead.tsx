import type { Locale } from "@web/src/i18n/utils";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import type { RelatedPostItem } from "../_utils/types";
import { AlsoReadCarousel } from "./AlsoReadCarousel";
import { PublishedDate } from "./PublishedDate";

interface AlsoReadProps {
  posts: RelatedPostItem[];
  locale: Locale;
  localePrefix: string;
  title: string;
  categorySlug?: string | null;
  viewMoreLabel: string;
  previousLabel: string;
  nextLabel: string;
}

export default function AlsoRead({
  posts,
  locale,
  localePrefix,
  title,
  categorySlug,
  viewMoreLabel,
  previousLabel,
  nextLabel,
}: AlsoReadProps) {
  if (posts.length === 0) return null;

  return (
    <section className="rounded-xl border border-white/8 bg-[#131521] p-5">
      <AlsoReadCarousel
        nextLabel={nextLabel}
        previousLabel={previousLabel}
        title={title}
        viewMore={
          categorySlug && (
            <Link
              className="shrink-0 text-xs font-semibold text-muted underline-offset-4 transition-colors duration-200 hover:text-accent-hover hover:underline"
              href={`/${localePrefix}blog/category/${categorySlug}` as Route}
            >
              {viewMoreLabel}
            </Link>
          )
        }
      >
        {posts.map((post) => (
          <article
            key={post.sys.id}
            className="group relative flex w-full shrink-0 snap-start flex-col"
          >
            <div className="relative mb-3 aspect-2/1 grow overflow-hidden rounded-lg bg-overlay">
              {post.image?.url && (
                <Image
                  fill
                  alt={post.image.title || post.title || ""}
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                  loading="lazy"
                  sizes="(min-width: 1280px) 328px, 100vw"
                  src={post.image.url}
                />
              )}
            </div>
            <p className="line-clamp-2 text-sm font-semibold leading-snug">
              <Link
                className="text-foreground transition-colors duration-200 after:absolute after:inset-0 group-hover:text-accent-hover"
                href={`/${localePrefix}blog/${post.slug}` as Route}
              >
                {post.title}
              </Link>
            </p>
            <PublishedDate
              className="mt-1 block text-xs text-muted"
              date={post.sys.firstPublishedAt}
              locale={locale}
            />
          </article>
        ))}
      </AlsoReadCarousel>
    </section>
  );
}
