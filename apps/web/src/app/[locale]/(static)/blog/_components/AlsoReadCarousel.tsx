"use client";

import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { type ReactNode, useEffect, useRef, useState } from "react";

// Snap rounding can leave scrollLeft a hair short of the true end
const END_EDGE = 1;

const ARROW_CLASS =
  "flex size-6 items-center justify-center rounded-full border border-border text-foreground/70 transition-colors duration-200 hover:border-accent/40 hover:text-accent-hover disabled:border-border/50 disabled:text-foreground/25";

interface AlsoReadCarouselProps {
  /** One slide per child — server-rendered, so every post ships in the HTML */
  children: ReactNode;
  title: string;
  viewMore?: ReactNode;
  previousLabel: string;
  nextLabel: string;
}

export function AlsoReadCarousel({
  children,
  title,
  viewMore,
  previousLabel,
  nextLabel,
}: AlsoReadCarouselProps) {
  const isRTL = useIsRTL();
  const trackRef = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const measure = () => {
      const maxScroll = track.scrollWidth - track.clientWidth;
      // Chrome reports scrollLeft negative in RTL (0 at start, -maxScroll at end)
      const scrolled = Math.abs(track.scrollLeft);
      setAtStart(scrolled <= END_EDGE);
      setAtEnd(scrolled >= maxScroll - END_EDGE);
    };

    measure();
    track.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);

    return () => {
      track.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, []);

  const scroll = (direction: "prev" | "next") => {
    const track = trackRef.current;
    if (!track) return;
    const step = track.clientWidth * (isRTL ? -1 : 1);
    track.scrollBy({
      left: direction === "next" ? step : -step,
      behavior: "smooth",
    });
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
          {title}
        </p>

        <div className="flex shrink-0 items-center gap-2">
          {viewMore}

          {/* A single related post leaves nothing to page through */}
          {!(atStart && atEnd) && (
            <div className="flex items-center gap-1">
              <button
                aria-label={previousLabel}
                className={ARROW_CLASS}
                disabled={atStart}
                onClick={() => scroll("prev")}
                type="button"
              >
                <CaretLeftIcon
                  className="rtl:rotate-180"
                  size={12}
                  weight="bold"
                />
              </button>

              <button
                aria-label={nextLabel}
                className={ARROW_CLASS}
                disabled={atEnd}
                onClick={() => scroll("next")}
                type="button"
              >
                <CaretRightIcon
                  className="rtl:rotate-180"
                  size={12}
                  weight="bold"
                />
              </button>
            </div>
          )}
        </div>
      </div>

      <div
        ref={trackRef}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain scrollbar-none"
      >
        {children}
      </div>
    </>
  );
}
