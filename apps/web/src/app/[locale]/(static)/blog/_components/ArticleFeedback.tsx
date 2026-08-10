"use client";

import { cn } from "@heroui/react";
import { ThumbsDownIcon, ThumbsUpIcon } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { event } from "nextjs-google-analytics";
import { useEffect, useState } from "react";

type Verdict = "up" | "down";

const storageKey = (slug: string, locale: string) =>
  `blog-feedback:${locale}:${slug}`;

export function ArticleFeedback({ slug }: { slug: string }) {
  const t = useTranslations("PAGES.BLOG_POST.FEEDBACK");
  const locale = useLocale();
  const [verdict, setVerdict] = useState<Verdict | null>(null);

  useEffect(() => {
    // Storage throws outright in Safari private mode and sandboxed iframes
    try {
      const stored = window.localStorage.getItem(storageKey(slug, locale));
      if (stored === "up" || stored === "down") setVerdict(stored);
    } catch {}
  }, [slug, locale]);

  const answer = (next: Verdict) => {
    setVerdict(next);
    try {
      window.localStorage.setItem(storageKey(slug, locale), next);
    } catch {}
    // value is 1/0 so "Event value / Event count" in GA reads as the helpfulness rate
    event("article_feedback", {
      value: next === "up" ? 1 : 0,
      article_slug: slug,
      locale,
      verdict: next,
    });
  };

  return (
    <div
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-4 rounded-xl border border-white/8 bg-[#131521] px-5 py-6 sm:flex-row sm:gap-6"
    >
      {verdict ? (
        <p className="text-sm font-medium text-foreground/80">
          {verdict === "up" ? t("THANKS_POSITIVE") : t("THANKS_NEGATIVE")}
        </p>
      ) : (
        <>
          <p className="text-sm font-semibold text-foreground">
            {t("QUESTION")}
          </p>
          <div className="flex items-center gap-2">
            <VerdictButton
              icon={<ThumbsUpIcon size={16} weight="bold" />}
              label={t("YES")}
              onClick={() => answer("up")}
            />
            <VerdictButton
              icon={<ThumbsDownIcon size={16} weight="bold" />}
              label={t("NO")}
              onClick={() => answer("down")}
            />
          </div>
        </>
      )}
    </div>
  );
}

function VerdictButton({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={cn(
        "inline-flex items-center gap-2 rounded-lg bg-surface-secondary px-4 py-2.5 text-sm font-semibold text-foreground/85 cursor-pointer",
        "transition-colors duration-200 hover:bg-surface-tertiary hover:text-foreground",
      )}
      onClick={onClick}
      type="button"
    >
      {icon}
      {label}
    </button>
  );
}
