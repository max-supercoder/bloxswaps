"use client";

import { Button } from "@heroui/react";
import { ArrowLeftIcon, ArrowRightIcon } from "@phosphor-icons/react";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

export interface FeaturedCarouselItem {
  id: string;
  href: string;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  imageAlt: string;
  date?: string | null;
  category?: string | null;
}

interface FeaturedCarouselProps {
  items: FeaturedCarouselItem[];
  locale: string;
  heading: React.ReactNode;
  readMoreLabel: string;
  previousLabel: string;
  nextLabel: string;
}

const ARROW_CLASS =
  "inline-flex h-9 w-9 items-center justify-center rounded-lg bg-dark-blue-two border border-blueGrey/20 text-white/70 hover:text-accent-hover hover:border-accent/40 transition-colors duration-200";

// Slack (px) for the at-start/at-end checks — snap + the row's px-1 padding rests off zero
const EDGE = 8;

export default function FeaturedCarousel({
  items,
  locale,
  heading,
  readMoreLabel,
  previousLabel,
  nextLabel,
}: FeaturedCarouselProps) {
  const isRTL = useIsRTL();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isAtStart, setIsAtStart] = useState(true);
  // Optimistic: with multiple cards the row overflows, so start enabled and let
  // the effect correct it. Avoids the next arrow flashing disabled before hydration.
  const [isAtEnd, setIsAtEnd] = useState(items.length <= 1);

  const checkScrollPosition = useCallback(() => {
    if (!scrollRef.current) return;

    const element = scrollRef.current;
    const maxScroll = element.scrollWidth - element.clientWidth;
    // In RTL, Chrome uses negative scrollLeft (0 at start, -maxScroll at end)
    const normalizedScroll = isRTL ? -element.scrollLeft : element.scrollLeft;

    setIsAtStart(normalizedScroll <= EDGE);
    setIsAtEnd(normalizedScroll >= maxScroll - EDGE);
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

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;

    const actualDirection = isRTL
      ? direction === "left"
        ? "right"
        : "left"
      : direction;

    const card = scrollRef.current.querySelector("article");
    const step = (card?.offsetWidth ?? 0) + 20;

    scrollRef.current.scrollBy({
      left: actualDirection === "left" ? -step : step,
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
            onPress={() => scroll("left")}
            className={ARROW_CLASS}
          >
            <ArrowLeftIcon size={18} className="rtl:rotate-180" />
          </Button>
          <Button
            isIconOnly
            aria-label={nextLabel}
            isDisabled={isAtEnd}
            onPress={() => scroll("right")}
            className={ARROW_CLASS}
          >
            <ArrowRightIcon size={18} className="rtl:rotate-180" />
          </Button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => (
          <FeaturedCard
            key={item.id}
            item={item}
            locale={locale}
            readMoreLabel={readMoreLabel}
          />
        ))}
      </div>
    </section>
  );
}

function FeaturedCard({
  item,
  locale,
  readMoreLabel,
}: {
  item: FeaturedCarouselItem;
  locale: string;
  readMoreLabel: string;
}) {
  return (
    <article className="group relative snap-start shrink-0 w-[280px] sm:w-[300px] flex flex-col bg-dark-blue-two rounded-xl overflow-hidden border border-blueGrey/10 hover:border-accent/20 transition-all duration-300 hover:shadow-[0_0_20px_rgba(234,56,77,0.15)]">
      <div className="relative aspect-video w-full overflow-hidden bg-dark">
        {item.imageUrl ? (
          <Image
            fill
            alt={item.imageAlt}
            className="object-cover transition-transform duration-700 group-hover:scale-105"
            loading="lazy"
            sizes="300px"
            src={item.imageUrl}
          />
        ) : (
          <div className="absolute inset-0 bg-dark-blue-two" />
        )}
        <div className="absolute inset-0 bg-linear-to-t from-black/50 to-transparent opacity-60" />
        {item.category && (
          <span className="absolute top-3 left-3 z-10 px-2.5 py-1 bg-accent/90 text-white text-[10px] uppercase tracking-wider rounded-full font-semibold">
            {item.category}
          </span>
        )}
      </div>

      <div className="p-5 flex flex-col grow">
        {item.date && (
          <p className="text-xs text-accent-hover mb-2 font-medium">
            <time dateTime={item.date}>
              {new Date(item.date).toLocaleDateString(locale, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </time>
          </p>
        )}
        <h3 className="text-base font-bold leading-snug mb-4">
          {/* Stretched link: the anchor text is the title only, but the whole card is clickable */}
          <Link
            className="text-white group-hover:text-accent-hover transition-colors duration-300 after:absolute after:inset-0 after:z-20 line-clamp-2"
            href={item.href as Route}
          >
            {item.title}
          </Link>
        </h3>
        <span
          aria-hidden="true"
          className="mt-auto inline-flex items-center text-sm font-medium text-accent group-hover:text-accent-hover transition-colors duration-300"
        >
          {readMoreLabel}
          <ArrowRightIcon
            size={14}
            className="ms-2 transition-transform duration-300 group-hover:translate-x-1 rtl:rotate-180"
          />
        </span>
      </div>
    </article>
  );
}
