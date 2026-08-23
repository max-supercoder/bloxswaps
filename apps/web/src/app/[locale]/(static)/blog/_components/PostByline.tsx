import { cn } from "@heroui/react";
import type { Author } from "@web/src/lib/contentful/__generated/sdk";
import type { Route } from "next";
import Link from "next/link";

interface PostBylineProps {
  date?: string | null;
  locale: string;
  authorName?: Author["name"];
  authorHref?: Route | null;
  month?: Intl.DateTimeFormatOptions["month"];
  className?: string;
}

export function PostByline({
  date,
  locale,
  authorName,
  authorHref,
  month = "long",
  className,
}: PostBylineProps) {
  if (!date && !authorName) return null;

  return (
    <p
      className={cn(
        "flex flex-wrap items-center gap-x-2 text-xs font-medium text-accent-hover",
        className,
      )}
    >
      {date && (
        <time dateTime={date}>
          {new Date(date).toLocaleDateString(locale, {
            year: "numeric",
            month,
            day: "numeric",
          })}
        </time>
      )}
      {date && authorName && (
        <span aria-hidden className="text-white/25">
          &bull;
        </span>
      )}
      {authorName &&
        (authorHref ? (
          <Link
            className="relative z-30 transition-colors duration-200 hover:text-white"
            href={authorHref}
          >
            {authorName}
          </Link>
        ) : (
          <span>{authorName}</span>
        ))}
    </p>
  );
}
