import { cn } from "@heroui/react";
import env from "@web/env.mts";
import type { Locale } from "@web/src/i18n/utils";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ResolvedArticleCta } from "../_utils/types";

interface ArticleCtaProps {
  cta: ResolvedArticleCta | null;
  fallbackImageUrl?: string | null;
  locale: Locale;
  localePrefix: string;
}

export default async function ArticleCta({
  cta,
  fallbackImageUrl,
  locale,
  localePrefix,
}: ArticleCtaProps) {
  const t = await getTranslations({ locale, namespace: "PAGES.BLOG_POST.CTA" });

  const { title, description, buttonLabel, url } = cta ?? {
    title: t("TITLE"),
    description: t("DESCRIPTION"),
    buttonLabel: t("BUTTON"),
    url: "/trade-mm2",
  };

  const imageUrl = cta?.image?.url ?? fallbackImageUrl;
  const path = url.replace(env.NEXT_PUBLIC_SITE_DOMAIN, "");
  const isExternal = !path.startsWith("/");

  return (
    <section className="relative isolate overflow-hidden rounded-xl border border-border bg-surface">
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
        <h2 className="text-balance text-base font-semibold leading-snug text-foreground">
          {title}
        </h2>
        {description && (
          <p className="mt-1.5 text-sm leading-relaxed text-foreground/70">
            {description}
          </p>
        )}

        <Link
          className="mt-4 inline-flex items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.98]"
          href={
            (isExternal ? path : `/${localePrefix}${path.slice(1)}`) as Route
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
