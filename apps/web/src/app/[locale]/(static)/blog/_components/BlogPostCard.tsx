import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";

interface BlogPostCardProps {
  href: string;
  title: string | null | undefined;
  description?: string | null;
  imageUrl?: string | null;
  imageAlt?: string;
  imageContainerClass?: string;
  imageObjectFit?: "object-cover" | "object-contain";
  badge?: string;
  date?: string | null;
  locale: string;
  readMoreLabel: string;
  showDescription?: boolean;
  sizes?: string;
}

export default function BlogPostCard({
  href,
  title,
  description,
  imageUrl,
  imageAlt,
  imageContainerClass = "aspect-video",
  imageObjectFit = "object-cover",
  badge,
  date,
  locale,
  readMoreLabel,
  showDescription = true,
  sizes = "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw",
}: BlogPostCardProps) {
  return (
    <article className="group relative h-full flex flex-col overflow-hidden bg-dark-blue-two rounded-xl transition-all duration-300 hover:shadow-[0_0_20px_rgba(234,56,77,0.15)] border border-blueGrey/10 hover:border-accent/20 hover:-translate-y-1">
      {imageUrl && (
        <div
          className={`relative w-full overflow-hidden ${imageContainerClass}`}
        >
          <Image
            fill
            alt={imageAlt || title || ""}
            className={`${imageObjectFit} transition-transform duration-500 group-hover:scale-105`}
            loading="lazy"
            sizes={sizes}
            src={imageUrl}
          />
          <div className="absolute inset-0 bg-linear-to-t from-black/60 to-transparent opacity-70" />
          {badge && (
            <div className="absolute top-3 left-3 z-10">
              <span className="px-2 py-1 bg-accent/90 text-white text-xs uppercase tracking-wider rounded-full font-medium">
                {badge}
              </span>
            </div>
          )}
        </div>
      )}
      <div className="grow p-5 flex flex-col">
        {date && (
          <p className="text-xs text-accent-hover mb-2 font-medium">
            <time dateTime={date}>
              {new Date(date).toLocaleDateString(locale, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </time>
          </p>
        )}
        <h2 className="text-lg font-bold mb-3">
          {/* Stretched link: the anchor text is the title only, but the whole card is clickable */}
          <Link
            className="text-white group-hover:text-accent-hover transition-colors duration-300 after:absolute after:inset-0 after:z-20"
            href={href as Route}
          >
            {title}
          </Link>
        </h2>
        {showDescription && description && (
          <p className="text-sm text-white/60 mb-4 line-clamp-2">
            {description}
          </p>
        )}
        <div className="mt-auto pt-3">
          <span
            aria-hidden="true"
            className="text-accent font-medium group-hover:text-accent-hover transition-all duration-300 flex items-center text-sm"
          >
            {readMoreLabel}
            <svg
              aria-hidden="true"
              className="w-3.5 h-3.5 ml-2 transition-transform duration-300 group-hover:translate-x-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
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
  );
}
