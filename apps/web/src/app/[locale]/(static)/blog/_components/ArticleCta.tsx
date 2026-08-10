import { cn } from "@heroui/react";
import env from "@web/env.mts";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ResolvedArticleCta } from "../_utils/types";

interface ArticleCtaProps {
  cta: ResolvedArticleCta;
  fallbackImageUrl?: string | null;
  localePrefix: string;
}

export default function ArticleCta({
  cta,
  fallbackImageUrl,
  localePrefix,
}: ArticleCtaProps) {
  const { title, description, buttonLabel, url } = cta;

  const imageUrl = cta.image?.url ?? fallbackImageUrl;
  const path = url.replace(env.NEXT_PUBLIC_SITE_DOMAIN, "");
  // Editors type bare slugs too, so only a scheme or a protocol-relative host leaves the site
  const isExternal = /^[a-z][a-z\d+.-]*:|^\/\//i.test(path);
  const internalPath = path.replace(/^\//, "");

  return (
    <section className="relative isolate shrink-0 overflow-hidden rounded-xl border border-white/8 bg-[#131521]">
      {imageUrl && (
        <>
          <Image
            fill
            alt=""
            className="-z-10 object-cover"
            sizes="(min-width: 1280px) 368px, 100vw"
            src={imageUrl}
          />
          <div className="-z-10 absolute inset-0 bg-linear-to-t from-background/95 via-background/85 to-background/45" />
        </>
      )}

      <div className={cn("p-5", imageUrl && "pt-16")}>
        <p className="text-balance text-base font-semibold leading-snug text-foreground">
          {title}
        </p>
        {description && (
          <p className="mt-1.5 text-sm leading-relaxed text-foreground/70">
            {description}
          </p>
        )}

        <Link
          className="mt-4 inline-flex items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.98]"
          href={
            (isExternal ? path : `/${localePrefix}${internalPath}`) as Route
          }
          {...(isExternal
            ? { target: "_blank", rel: "noopener noreferrer" }
            : {})}
        >
          {buttonLabel}
        </Link>
      </div>
    </section>
  );
}
