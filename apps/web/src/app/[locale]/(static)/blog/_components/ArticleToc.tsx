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

const TOC_SHEET_ID = "article-toc-sheet";

// Written out in full because Tailwind can't see classes built by interpolation.
const HEADING_INDENT: Record<ArticleHeading["level"], string> = {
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
  const tCommon = useTranslations("COMMON");
  const [activeIndex, setActiveIndex] = useState(0);
  const [progress, setProgress] = useState(0);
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
        <TocHeader className="mb-4" progress={progress} title={t("TITLE")} />

        <TocList
          activeIndex={activeIndex}
          headings={headings}
          onNavigate={close}
        />
      </nav>

      <div className="fixed inset-x-0 bottom-0 z-40 xl:hidden">
        <button
          aria-label={tCommon("CLOSE")}
          className={cn(
            "fixed inset-0 -z-10 bg-black/70 backdrop-blur-[2px] transition-opacity duration-300 ease-out",
            !open && "pointer-events-none opacity-0",
          )}
          onClick={close}
          tabIndex={-1}
          type="button"
        />

        <div className="overflow-hidden border-t border-border bg-overlay pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-12px_36px_rgba(0,0,0,0.55)]">
          <div
            className={cn(
              "max-h-[55vh] overflow-y-auto p-4",
              !open && "hidden",
            )}
            id={TOC_SHEET_ID}
          >
            <TocHeader
              className="mb-3"
              progress={progress}
              title={t("ON_THIS_PAGE")}
            />
            <TocList
              activeIndex={activeIndex}
              headings={headings}
              numbered
              onNavigate={close}
            />
          </div>

          <div className="relative">
            <button
              aria-controls={TOC_SHEET_ID}
              aria-expanded={open}
              className="flex w-full items-center gap-3.5 p-4 text-start"
              onClick={() => setOpen((wasOpen) => !wasOpen)}
              type="button"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-accent/40 bg-accent/15 text-accent">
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
                  "flex size-10 shrink-0 items-center justify-center rounded-full transition-colors duration-200",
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
              className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-separator"
              role="progressbar"
            >
              <span
                className="block h-full bg-accent transition-[width] duration-150 ease-out"
                style={{ width: `${progress}%` }}
              />
            </span>
          </div>
        </div>
      </div>
    </>
  );
}

function TocHeader({
  className,
  progress,
  title,
}: {
  className: string;
  progress: number;
  title: string;
}) {
  const t = useTranslations("PAGES.BLOG_POST.TABLE_OF_CONTENTS");

  return (
    <div className={cn("flex items-baseline justify-between gap-3", className)}>
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
        {title}
      </p>
      <span className="text-xs font-semibold tabular-nums text-muted">
        {t("PERCENT_READ", { percent: progress })}
      </span>
    </div>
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
