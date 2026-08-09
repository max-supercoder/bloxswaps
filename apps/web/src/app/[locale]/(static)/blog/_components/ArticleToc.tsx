"use client";

import { cn } from "@heroui/react";
import {
  CaretDownIcon,
  CheckIcon,
  ListBulletsIcon,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { ArticleHeading } from "../_utils/blog-renderer";

// A heading counts as "current" once it crosses this far below the viewport top,
// which is roughly where the fixed site header stops covering the article.
const ACTIVE_OFFSET = 140;

// Written out in full because Tailwind can't see classes built by interpolation.
const HEADING_INDENT: Record<number, string> = {
  1: "",
  2: "",
  3: "ps-4",
  4: "ps-8",
  5: "ps-12",
  6: "ps-16",
};

interface ArticleTocProps {
  headings: ArticleHeading[];
  /** id of the element whose scroll-through drives the progress readout */
  articleId: string;
}

export function ArticleToc({ headings, articleId }: ArticleTocProps) {
  const t = useTranslations("PAGES.BLOG_POST.TABLE_OF_CONTENTS");
  const [activeIndex, setActiveIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [inArticle, setInArticle] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let frame = 0;

    const measure = () => {
      frame = 0;

      let current = 0;
      headings.forEach((heading, index) => {
        const top = document
          .getElementById(heading.id)
          ?.getBoundingClientRect().top;
        if (top != null && top <= ACTIVE_OFFSET) current = index;
      });
      setActiveIndex(current);

      const article = document.getElementById(articleId);
      if (!article) return;

      const { top, height } = article.getBoundingClientRect();
      const scrollable = height - window.innerHeight;
      const read = scrollable > 0 ? -top / scrollable : Number(top <= 0);
      setProgress(Math.round(Math.min(1, Math.max(0, read)) * 100));
      setInArticle(top < 0);
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [headings, articleId]);

  const close = () => setOpen(false);

  if (headings.length === 0) return null;

  const active = headings[activeIndex];

  return (
    <>
      <nav
        aria-label={t("TITLE")}
        className="hidden rounded-xl border border-border bg-surface p-5 xl:block"
      >
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
            {t("TITLE")}
          </h2>
          <span className="text-xs font-semibold tabular-nums text-muted">
            {t("PERCENT_READ", { percent: progress })}
          </span>
        </div>

        <TocList
          activeIndex={activeIndex}
          headings={headings}
          onNavigate={close}
        />
      </nav>

      <div
        className={cn(
          "fixed inset-x-3 bottom-3 z-40 transition-[opacity,transform] duration-300 ease-out xl:hidden",
          inArticle
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-4 opacity-0",
        )}
      >
        <div
          className={cn(
            "mb-2 max-h-[55vh] overflow-y-auto rounded-xl border border-border bg-overlay p-4",
            !open && "hidden",
          )}
          id="article-toc-sheet"
        >
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
              {t("ON_THIS_PAGE")}
            </h2>
            <span className="text-xs font-semibold tabular-nums text-muted">
              {t("PERCENT_READ", { percent: progress })}
            </span>
          </div>
          <TocList
            activeIndex={activeIndex}
            headings={headings}
            numbered
            onNavigate={close}
          />
        </div>

        <div className="relative overflow-hidden rounded-xl border border-border bg-overlay">
          <button
            aria-controls="article-toc-sheet"
            aria-expanded={open}
            className="flex w-full items-center gap-3 p-2.5 text-start"
            onClick={() => setOpen((wasOpen) => !wasOpen)}
            type="button"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-secondary text-foreground/70">
              <ListBulletsIcon size={18} weight="bold" />
            </span>

            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1 text-[0.6875rem] font-semibold uppercase tracking-[0.08em]">
                <span className="text-accent tabular-nums">
                  {t("SECTION_NUMBER", {
                    number: String(activeIndex + 1).padStart(2, "0"),
                  })}
                </span>
                <span className="text-muted tabular-nums">
                  / {String(headings.length).padStart(2, "0")}
                </span>
              </span>
              <span className="block truncate text-sm font-medium text-foreground">
                {active?.text}
              </span>
            </span>

            <span
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors duration-200",
                open
                  ? "bg-accent text-accent-foreground"
                  : "bg-surface-secondary text-foreground/70",
              )}
            >
              <CaretDownIcon
                className={cn(
                  "transition-transform duration-300",
                  !open && "rotate-180",
                )}
                size={18}
                weight="bold"
              />
            </span>
          </button>

          <span
            aria-label={t("PROGRESS_LABEL")}
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={progress}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-separator"
            role="progressbar"
          >
            <span
              className="block h-full bg-accent transition-[width] duration-150 ease-out"
              style={{ width: `${progress}%` }}
            />
          </span>
        </div>
      </div>
    </>
  );
}

function TocList({
  headings,
  activeIndex,
  numbered = false,
  onNavigate,
}: {
  headings: ArticleHeading[];
  activeIndex: number;
  numbered?: boolean;
  onNavigate: () => void;
}) {
  return (
    <ol className="space-y-0.5 text-start">
      {headings.map((heading, index) => {
        const isActive = index === activeIndex;
        const isRead = index < activeIndex;

        return (
          <li key={heading.id} className={HEADING_INDENT[heading.level]}>
            <a
              aria-current={isActive ? "location" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors duration-200",
                isActive
                  ? "bg-surface-secondary font-semibold text-foreground"
                  : "font-medium text-muted hover:bg-surface-secondary/50 hover:text-foreground",
              )}
              href={`#${heading.id}`}
              onClick={onNavigate}
            >
              <Marker
                index={index}
                isActive={isActive}
                isRead={isRead}
                numbered={numbered}
              />
              <span className="min-w-0 flex-1">{heading.text}</span>
            </a>
          </li>
        );
      })}
    </ol>
  );
}

function Marker({
  index,
  isActive,
  isRead,
  numbered,
}: {
  index: number;
  isActive: boolean;
  isRead: boolean;
  numbered: boolean;
}) {
  if (!numbered) {
    return (
      <span
        className={cn(
          "size-1.5 shrink-0 rounded-full transition-colors duration-200",
          isActive ? "bg-accent" : "bg-muted/40",
        )}
      />
    );
  }

  if (isRead) {
    return (
      <span className="flex size-5 shrink-0 items-center justify-center text-success">
        <CheckIcon size={14} weight="bold" />
      </span>
    );
  }

  return (
    <span
      className={cn(
        "w-5 shrink-0 text-center text-[0.6875rem] font-semibold tabular-nums",
        isActive ? "text-accent" : "text-muted/60",
      )}
    >
      {String(index + 1).padStart(2, "0")}
    </span>
  );
}
