import type { Category } from "@bloxswaps/database";
import { CaretRightIcon } from "@phosphor-icons/react/dist/ssr";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import type { BlogPostCard } from "../_utils";

interface AlsoReadProps {
  posts: BlogPostCard[];
  locale: BlogPostCard["locale"];
  localePrefix: string;
  title: string;
  categorySlug?: Category["slug"] | null;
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
  return (
    <section className="bg-dark-blue-two border border-blueGrey/10 rounded-xl p-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-xl font-bold text-white">{title}</h2>

        {categorySlug && (
          <Link
            className="group shrink-0 inline-flex items-center gap-1 rounded-lg border border-blueGrey/20 px-2.5 py-1.5 text-xs font-semibold text-white/70 transition-colors hover:border-accent/40 hover:text-accent-hover"
            href={`/${localePrefix}blog/category/${categorySlug}` as Route}
          >
            {viewMoreLabel}
            <CaretRightIcon
              className="transition-transform duration-300 group-hover:translate-x-0.5 rtl:rotate-180"
              size={14}
              weight="bold"
            />
          </Link>
        )}
      </div>

      <ul className="space-y-4">
        {posts.map((post) => (
          <li key={post.id}>
            <article className="group relative flex items-start gap-3">
              {post.featuredImageUrl && (
                <div className="relative w-20 h-16 shrink-0 overflow-hidden rounded-lg">
                  <Image
                    fill
                    alt={post.featuredImageAlt || post.title}
                    className="object-contain transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                    sizes="80px"
                    src={post.featuredImageUrl}
                  />
                </div>
              )}
              <div className="min-w-0">
                <h3 className="text-sm font-medium leading-snug line-clamp-2">
                  <Link
                    className="text-white group-hover:text-accent-hover transition-colors duration-300 after:absolute after:inset-0"
                    href={`/${localePrefix}blog/${post.slug}` as Route}
                  >
                    {post.title}
                  </Link>
                </h3>
                {post.publishedAt && (
                  <p className="text-xs text-white/50 mt-1">
                    <time dateTime={String(post.publishedAt)}>
                      {new Date(post.publishedAt).toLocaleDateString(locale, {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </time>
                  </p>
                )}
              </div>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
