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
    <Link className="block group" href={href as Route}>
      <article className="overflow-hidden rounded-xl transition-all duration-300 group-hover:-translate-y-1 shadow-lg group-hover:shadow-[0_8px_30px_rgba(234,56,77,0.2)]">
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

            <h2 className="text-lg font-bold mb-3 text-white group-hover:text-accent-hover transition-colors duration-300 leading-tight">
              {title}
            </h2>

            <div className="inline-block mt-2 px-4 py-1.5 rounded-lg bg-accent/30 text-white group-hover:bg-accent transition-all duration-300 text-xs font-medium">
              {readMoreLabel}
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}
