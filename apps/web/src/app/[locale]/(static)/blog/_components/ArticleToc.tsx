"use client";

import { cn, Disclosure } from "@heroui/react";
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

// Entries the desktop list shows before the "show more" button takes over
const COLLAPSED_HEADING_COUNT = 4;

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
  const [expanded, setExpanded] = useState(false);

  // Shrinking the root's top edge moves the crossing line to ACTIVE_OFFSET, so a
  // heading only reports in at the moment it passes under the header — the rect
  // the entry carries is measured then and needs no scroll-time re-read.
  useEffect(() => {
    const passed = new Set<ArticleHeading["id"]>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.boundingClientRect.top < ACTIVE_OFFSET)
            passed.add(entry.target.id);
          else passed.delete(entry.target.id);
        }

        let current = 0;
        headings.forEach((heading, index) => {
          if (passed.has(heading.id)) current = index;
        });
        setActiveIndex(current);
      },
      { rootMargin: `-${ACTIVE_OFFSET}px 0px 0px 0px` },
    );

    for (const heading of headings) {
      const element = document.getElementById(heading.id);
      if (element) observer.observe(element);
    }

    return () => observer.disconnect();
  }, [headings]);

  useEffect(() => {
    const article = document.getElementById(articleId);
    if (!article) return;

    let frame = 0;

    const measure = () => {
      frame = 0;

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
  }, [articleId]);

  const close = () => setOpen(false);

  if (headings.length === 0) return null;

  const active = headings[activeIndex];
  const hiddenCount = headings.length - COLLAPSED_HEADING_COUNT;

  return (
    <>
      <nav
        aria-label={t("TITLE")}
        className="hidden rounded-xl border border-white/8 bg-panel p-5 xl:block"
      >
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.08em] text-muted">
          {t("TITLE")}
        </p>

        <TocList
          activeIndex={activeIndex}
          headings={headings.slice(0, COLLAPSED_HEADING_COUNT)}
          onNavigate={close}
        />

        {hiddenCount > 0 && (
          <Disclosure isExpanded={expanded} onExpandedChange={setExpanded}>
            <Disclosure.Content>
              <div className="pt-0.5">
                <TocList
                  activeIndex={activeIndex}
                  headings={headings.slice(COLLAPSED_HEADING_COUNT)}
                  onNavigate={close}
                  startIndex={COLLAPSED_HEADING_COUNT}
                />
              </div>
            </Disclosure.Content>

            <Disclosure.Trigger className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-muted transition-colors duration-200 hover:bg-accent/8 hover:text-foreground">
              {expanded
                ? t("SHOW_LESS")
                : t("SHOW_MORE", { count: hiddenCount })}
              <CaretDownIcon
                className={cn(
                  "transition-transform duration-250",
                  expanded && "rotate-180",
                )}
                size={14}
                weight="bold"
              />
            </Disclosure.Trigger>
          </Disclosure>
        )}
      </nav>

      <div className="fixed inset-x-0 bottom-0 z-40 xl:hidden">
        <button
          aria-label={tCommon("CLOSE")}
          className={cn(
            "fixed inset-0 -z-10 bg-black/55 transition-all duration-300 ease-out",
            !open && "pointer-events-none opacity-0",
          )}
          onClick={close}
          tabIndex={-1}
          type="button"
        />

        <Disclosure
          className="pb-[env(safe-area-inset-bottom,0px)]"
          isExpanded={open}
          onExpandedChange={setOpen}
        >
          <Disclosure.Content>
            <div className="px-3 pb-3">
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-overlay shadow-[0_18px_48px_rgba(0,0,0,0.55)]">
                <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                    {t("ON_THIS_PAGE")}
                  </p>
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted">
                    {t.rich("PERCENT_READ", {
                      percent: progress,
                      value: (chunks) => (
                        <span className="text-accent tabular-nums">
                          {chunks}
                        </span>
                      ),
                    })}
                  </p>
                </div>

                <div className="h-px bg-white/8" />

                <div className="max-h-[50vh] overflow-y-auto p-2">
                  <TocList
                    activeIndex={activeIndex}
                    headings={headings}
                    numbered
                    onNavigate={close}
                  />
                </div>
              </div>
            </div>
          </Disclosure.Content>

          <div className="relative border-t border-border bg-overlay shadow-[0_-12px_36px_rgba(0,0,0,0.55)]">
            <Disclosure.Trigger className="flex w-full items-center gap-3.5 p-4 text-start">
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
                  "flex size-10 shrink-0 items-center justify-center rounded-full border transition-colors duration-200",
                  open
                    ? "border-accent/45 bg-accent/10 text-accent"
                    : "border-transparent bg-surface-secondary text-foreground/70",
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
            </Disclosure.Trigger>

            <span
              aria-label={t("PROGRESS_LABEL")}
              aria-valuemax={100}
              aria-valuemin={0}
              aria-valuenow={progress}
              className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-separator"
              role="progressbar"
            >
              <span
                className="block h-full bg-accent shadow-[0_0_10px_rgba(227,60,60,0.8)] transition-[width] duration-150 ease-out"
                style={{ width: `${progress}%` }}
              />
            </span>
          </div>
        </Disclosure>
      </div>
    </>
  );
}

function TocList({
  headings,
  activeIndex,
  numbered = false,
  onNavigate,
  startIndex = 0,
}: {
  headings: ArticleHeading[];
  activeIndex: number;
  numbered?: boolean;
  onNavigate: () => void;
  /** offset of this slice within the full heading list */
  startIndex?: number;
}) {
  return (
    <ol className={cn("text-start", numbered ? "space-y-1" : "space-y-0.5")}>
      {headings.map((heading, sliceIndex) => {
        const index = startIndex + sliceIndex;
        const isActive = index === activeIndex;
        const isRead = index < activeIndex;

        return (
          <li key={heading.id} className={HEADING_INDENT[heading.level]}>
            <a
              aria-current={isActive ? "location" : undefined}
              className={cn(
                "flex items-center transition-colors duration-200",
                numbered
                  ? "gap-3.5 rounded-xl border-s-[3px] px-3.5 py-3 text-[0.9375rem]"
                  : "gap-2.5 rounded-lg px-2.5 py-2 text-sm",
                isActive
                  ? "bg-accent/10 font-semibold text-foreground"
                  : "font-medium text-muted hover:bg-accent/8 hover:text-foreground",
                numbered && (isActive ? "border-accent" : "border-transparent"),
              )}
              href={`#${heading.id}`}
              onClick={onNavigate}
            >
              <Marker index={index} isActive={isActive} numbered={numbered} />
              <span className="min-w-0 flex-1">{heading.text}</span>

              {numbered && isRead && (
                <CheckIcon
                  className="shrink-0 text-success"
                  size={16}
                  weight="bold"
                />
              )}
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
  numbered,
}: {
  index: number;
  isActive: boolean;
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

  return (
    <span
      className={cn(
        "shrink-0 text-start text-xs font-semibold tabular-nums",
        isActive ? "text-accent" : "text-muted/60",
      )}
    >
      {String(index + 1).padStart(2, "0")}
    </span>
  );
}
