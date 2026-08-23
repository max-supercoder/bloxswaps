import type { Author } from "@web/src/lib/contentful/__generated/sdk";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { PostByline } from "./PostByline";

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
  authorName?: Author["name"];
  authorHref?: Route | null;
  locale: string;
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
  authorName,
  authorHref,
  locale,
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
        <PostByline
          authorHref={authorHref}
          authorName={authorName}
          className="mb-2"
          date={date}
          locale={locale}
        />
        <h2 className="text-lg font-bold">
          <Link
            className="line-clamp-2 text-white group-hover:text-accent-hover transition-colors duration-300 after:absolute after:inset-0 after:z-20"
            href={href as Route}
          >
            {title}
          </Link>
        </h2>
        {showDescription && description && (
          <p className="mt-3 text-sm text-white/60 line-clamp-2">
            {description}
          </p>
        )}
      </div>
    </article>
  );
}
