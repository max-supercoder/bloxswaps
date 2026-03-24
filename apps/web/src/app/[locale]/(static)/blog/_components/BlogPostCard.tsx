import { Link } from "@web/src/i18n/navigation";
import Image from "next/image";
import type { ComponentProps } from "react";

interface BlogPostCardProps {
  href: ComponentProps<typeof Link>["href"];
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
}: BlogPostCardProps) {
  return (
    <Link className="block group" href={href} locale={locale}>
      <article className="h-full flex flex-col overflow-hidden bg-dark-blue-two rounded-xl transition-all duration-300 hover:shadow-[0_0_20px_rgba(234,56,77,0.15)] border border-blueGrey/10 hover:border-primary-500/20 group-hover:-translate-y-1">
        {imageUrl && (
          <div
            className={`relative w-full overflow-hidden ${imageContainerClass}`}
          >
            <Image
              fill
              alt={imageAlt || title || ""}
              className={`${imageObjectFit} transition-transform duration-500 group-hover:scale-105`}
              loading="lazy"
              src={imageUrl}
            />
            <div className="absolute inset-0 bg-linear-to-t from-black/60 to-transparent opacity-70" />
            {badge && (
              <div className="absolute top-3 left-3 z-10">
                <span className="px-2 py-1 bg-primary-500/90 text-white text-xs uppercase tracking-wider rounded-full font-medium">
                  {badge}
                </span>
              </div>
            )}
          </div>
        )}
        <div className="grow p-5 flex flex-col">
          {date && (
            <p className="text-xs text-primary-400 mb-2 font-medium">
              <time dateTime={date}>
                {new Date(date).toLocaleDateString(locale, {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </time>
            </p>
          )}
          <h3 className="text-lg font-bold mb-3 text-white group-hover:text-primary-400 transition-colors duration-300">
            {title}
          </h3>
          {showDescription && description && (
            <p className="text-sm text-white/60 mb-4 line-clamp-2">
              {description}
            </p>
          )}
          <div className="mt-auto pt-3">
            <span className="text-primary-500 font-medium group-hover:text-primary-400 transition-all duration-300 flex items-center text-sm">
              {readMoreLabel}
              <svg
                className="w-3.5 h-3.5 ml-2 transition-transform duration-300 group-hover:translate-x-1"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <title>Read article arrow</title>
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
    </Link>
  );
}
