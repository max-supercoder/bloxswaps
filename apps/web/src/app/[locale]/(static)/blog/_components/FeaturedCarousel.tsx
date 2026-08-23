"use client";

import { Button, cn } from "@heroui/react";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import type { Author } from "@web/src/lib/contentful/__generated/sdk";
import type { Route } from "next";
import { useCallback, useEffect, useRef, useState } from "react";
import { MdChevronLeft, MdChevronRight } from "react-icons/md";
import BlogPostCard from "./BlogPostCard";

export interface FeaturedCarouselItem {
  id: string;
  href: string;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  imageAlt: string;
  date?: string | null;
  authorName?: Author["name"];
  authorHref?: Route | null;
}

interface FeaturedCarouselProps {
  items: FeaturedCarouselItem[];
  locale: string;
  heading: React.ReactNode;
  previousLabel: string;
  nextLabel: string;
}

const ARROW_BASE =
  "inline-flex h-9 w-9 items-center justify-center rounded-lg bg-dark-blue-two border transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const ARROW_ENABLED =
  "border-blueGrey/20 text-white/70 hover:text-accent-hover hover:border-accent/40 cursor-pointer";
const ARROW_DISABLED = "border-blueGrey/10 text-white/25 cursor-not-allowed";

// Slack (px) for the at-end check — snap rounding can leave scrollLeft short of maxScroll
const END_EDGE = 1;

export default function FeaturedCarousel({
  items,
  locale,
  heading,
  previousLabel,
  nextLabel,
}: FeaturedCarouselProps) {
  const isRTL = useIsRTL();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isAtStart, setIsAtStart] = useState(true);
  const [isAtEnd, setIsAtEnd] = useState(false);

  const checkScrollPosition = useCallback(() => {
    if (!scrollRef.current) return;
    const element = scrollRef.current;
    const maxScroll = element.scrollWidth - element.clientWidth;
    // In RTL, Chrome uses negative scrollLeft (0 at start, -maxScroll at end)
    const normalizedScroll = isRTL ? -element.scrollLeft : element.scrollLeft;
    setIsAtStart(normalizedScroll <= 0);
    setIsAtEnd(normalizedScroll >= maxScroll - END_EDGE);
  }, [isRTL]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    checkScrollPosition();
    element.addEventListener("scroll", checkScrollPosition);
    window.addEventListener("resize", checkScrollPosition);
    return () => {
      element.removeEventListener("scroll", checkScrollPosition);
      window.removeEventListener("resize", checkScrollPosition);
    };
  }, [checkScrollPosition]);

  const scroll = (direction: "prev" | "next") => {
    if (!scrollRef.current) return;
    const actualDirection = isRTL
      ? direction === "prev"
        ? "next"
        : "prev"
      : direction;
    const card = scrollRef.current.querySelector<HTMLElement>(
      "[data-carousel-card]",
    );
    const step = (card?.offsetWidth ?? 0) + 20;
    scrollRef.current.scrollBy({
      left: actualDirection === "prev" ? -step : step,
      behavior: "smooth",
    });
  };

  return (
    <section>
      <div className="flex items-center justify-between gap-4 mb-8">
        <h2 className="text-2xl sm:text-3xl font-bold text-white">{heading}</h2>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            isIconOnly
            aria-label={previousLabel}
            isDisabled={isAtStart}
            className={cn(
              ARROW_BASE,
              isAtStart ? ARROW_DISABLED : ARROW_ENABLED,
            )}
            onPress={() => scroll("prev")}
          >
            <MdChevronLeft size={18} className="rtl:rotate-180" />
          </Button>
          <Button
            isIconOnly
            aria-label={nextLabel}
            isDisabled={isAtEnd}
            className={cn(ARROW_BASE, isAtEnd ? ARROW_DISABLED : ARROW_ENABLED)}
            onPress={() => scroll("next")}
          >
            <MdChevronRight size={18} className="rtl:rotate-180" />
          </Button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="max-w-full overflow-x-auto overflow-y-clip snap-x snap-mandatory scrollbar-none"
      >
        <div className="flex gap-5 py-2">
          {items.map((item) => (
            <div
              key={item.id}
              data-carousel-card
              className="w-70 sm:w-75 shrink-0 snap-start"
            >
              <BlogPostCard
                href={item.href}
                title={item.title}
                description={item.description}
                imageUrl={item.imageUrl}
                imageAlt={item.imageAlt}
                date={item.date}
                authorName={item.authorName}
                authorHref={item.authorHref}
                locale={locale}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
