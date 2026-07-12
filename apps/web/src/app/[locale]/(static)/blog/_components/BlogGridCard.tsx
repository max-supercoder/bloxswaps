import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";

interface BlogGridCardProps {
  href: string;
  title: string | null | undefined;
  imageUrl?: string | null;
  imageAlt?: string;
  date?: string | null;
  locale: string;
  readMoreLabel: string;
  sizes?: string;
}

export default function BlogGridCard({
  href,
  title,
  imageUrl,
  imageAlt,
  date,
  locale,
  readMoreLabel,
  sizes = "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw",
}: BlogGridCardProps) {
  return (
    <article className="group relative overflow-hidden rounded-xl transition-all duration-300 hover:-translate-y-1 shadow-lg hover:shadow-[0_8px_30px_rgba(234,56,77,0.2)]">
      <div className="relative aspect-square w-full">
        {imageUrl ? (
          <Image
            fill
            alt={imageAlt || title || ""}
            className="object-contain transition-transform duration-700 group-hover:scale-105"
            sizes={sizes}
            src={imageUrl}
          />
        ) : (
          <div className="absolute inset-0 bg-dark-blue-two" />
        )}

        <div className="absolute inset-0 bg-linear-to-t from-black to-transparent opacity-80" />

        <div className="absolute inset-0 flex flex-col justify-end p-6 text-center">
          {date && (
            <p className="text-xs text-accent-hover mb-2 font-medium">
              <time dateTime={date}>
                {new Date(date).toLocaleDateString(locale, {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </time>
            </p>
          )}

          <h2 className="text-lg font-bold mb-3 leading-tight">
            {/* Stretched link: the anchor text is the title only, but the whole card is clickable */}
            <Link
              className="text-white group-hover:text-accent-hover transition-colors duration-300 after:absolute after:inset-0 after:z-20"
              href={href as Route}
            >
              {title}
            </Link>
          </h2>

          <div
            aria-hidden="true"
            className="inline-block mt-2 px-4 py-1.5 rounded-lg bg-accent/30 text-white group-hover:bg-accent transition-all duration-300 text-xs font-medium"
          >
            {readMoreLabel}
          </div>
        </div>
      </div>
    </article>
  );
}
