import { CaretRightIcon } from "@phosphor-icons/react/dist/ssr";
import type { Locale } from "@web/src/i18n/utils";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import type { RelatedPostItem } from "../_utils/types";
import { PublishedDate } from "./PublishedDate";

interface AlsoReadProps {
  posts: RelatedPostItem[];
  locale: Locale;
  localePrefix: string;
  title: string;
  categorySlug?: string | null;
  viewMoreLabel: string;
}

export default function AlsoRead({
  posts,
  locale,
  localePrefix,
  title,
  categorySlug,
  viewMoreLabel,
}: AlsoReadProps) {
  const [lead, ...rest] = posts;
  if (!lead) return null;

  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
          {title}
        </h2>

        {categorySlug && (
          <Link
            className="group inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-muted transition-colors hover:text-accent-hover"
            href={`/${localePrefix}blog/category/${categorySlug}` as Route}
          >
            {viewMoreLabel}
            <CaretRightIcon
              className="transition-transform duration-300 group-hover:translate-x-0.5 rtl:rotate-180"
              size={12}
              weight="bold"
            />
          </Link>
        )}
      </div>

      <article className="group relative">
        {lead.image?.url && (
          <div className="relative mb-3 aspect-video overflow-hidden rounded-lg bg-overlay">
            <Image
              fill
              alt={lead.image.title || lead.title || ""}
              className="object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
              sizes="(min-width: 1280px) 328px, 100vw"
              src={lead.image.url}
            />
          </div>
        )}
        <h3 className="text-sm font-semibold leading-snug">
          <Link
            className="text-foreground transition-colors duration-200 after:absolute after:inset-0 group-hover:text-accent-hover"
            href={`/${localePrefix}blog/${lead.slug}` as Route}
          >
            {lead.title}
          </Link>
        </h3>
        <PublishedDate
          className="mt-1 block text-xs text-muted"
          date={lead.sys.firstPublishedAt}
          locale={locale}
        />
      </article>

      {rest.length > 0 && (
        <ul className="mt-4 space-y-3 border-t border-separator pt-4">
          {rest.map((post) => (
            <li key={post.sys.id}>
              <article className="group relative flex items-start gap-3">
                {post.image?.url && (
                  <div className="relative h-13 w-19 shrink-0 overflow-hidden rounded-lg bg-overlay">
                    <Image
                      fill
                      alt={post.image.title || post.title || ""}
                      className="object-cover"
                      loading="lazy"
                      sizes="76px"
                      src={post.image.url}
                    />
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="line-clamp-2 text-sm font-medium leading-snug">
                    <Link
                      className="text-foreground/85 transition-colors duration-200 after:absolute after:inset-0 group-hover:text-accent-hover"
                      href={`/${localePrefix}blog/${post.slug}` as Route}
                    >
                      {post.title}
                    </Link>
                  </h3>
                  <PublishedDate
                    className="mt-1 block text-xs text-muted"
                    date={post.sys.firstPublishedAt}
                    locale={locale}
                  />
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
