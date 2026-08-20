"use client";

import { cn } from "@heroui/react";
import { ThumbsDownIcon, ThumbsUpIcon } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { event } from "nextjs-google-analytics";
import { useEffect, useRef, useState } from "react";

type Verdict = "up" | "down";

const verdictKey = (slug: string, locale: string) =>
  `blog-feedback:${locale}:${slug}`;

const viewKey = (slug: string, locale: string) =>
  `blog-feedback-view:${locale}:${slug}`;

const readStorage = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStorage = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {}
};

export function ArticleFeedback({ slug }: { slug: string }) {
  const t = useTranslations("PAGES.BLOG_POST.FEEDBACK");
  const locale = useLocale();
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stored = readStorage(verdictKey(slug, locale));
    if (stored === "up" || stored === "down") setVerdict(stored);
  }, [slug, locale]);

  useEffect(() => {
    const element = feedbackRef.current;
    // one view per reader per article — refreshes would otherwise skew the rate
    if (!element || readStorage(viewKey(slug, locale))) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;

        writeStorage(viewKey(slug, locale), "1");
        event("article_feedback_view", {
          article_slug: slug,
          locale,
          feedback_views: 1,
        });

        observer.disconnect();
      },
      {
        threshold: 0.01, // 1% must be visible to count as a view
      },
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [slug, locale]);

  const answer = (next: Verdict) => {
    setVerdict(next);
    writeStorage(verdictKey(slug, locale), next);
    // value is 1/0 so "Event value / Event count" in GA reads as the helpfulness rate
    event("article_feedback", {
      value: next === "up" ? 1 : 0,
      article_slug: slug,
      locale,
      verdict: next,
      feedback_clicks: 1,
    });
  };

  return (
    <div
      ref={feedbackRef}
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-4 rounded-xl border border-white/8 bg-panel px-5 py-6 sm:flex-row sm:gap-6"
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
              label={t("YES")}
              onClick={() => answer("up")}
              verdict="up"
            />
            <VerdictButton
              label={t("NO")}
              onClick={() => answer("down")}
              verdict="down"
            />
          </div>
        </>
      )}
    </div>
  );
}

function VerdictButton({
  label,
  onClick,
  verdict,
}: {
  label: string;
  onClick: () => void;
  verdict: Verdict;
}) {
  const isUp = verdict === "up";
  const Icon = isUp ? ThumbsUpIcon : ThumbsDownIcon;

  return (
    <button
      className={cn(
        "group inline-flex cursor-pointer items-center gap-2 rounded-lg border border-transparent bg-surface-secondary px-4 py-2.5 text-sm font-semibold text-foreground/85",
        "transition-[color,background-color,border-color,transform] duration-200 active:scale-[0.97]",
        isUp
          ? "hover:border-success/40 hover:bg-success/10 hover:text-success"
          : "hover:border-danger/40 hover:bg-danger/10 hover:text-danger",
      )}
      onClick={onClick}
      type="button"
    >
      <Icon
        className={cn(
          "transition-transform duration-200 group-hover:scale-110",
          isUp
            ? "group-hover:-translate-y-0.5 group-hover:-rotate-12"
            : "group-hover:translate-y-0.5 group-hover:rotate-12",
        )}
        size={16}
        weight="bold"
      />
      {label}
    </button>
  );
}
