"use client";

import { Button } from "@heroui/react";
import type { BlogCollectionItem } from "@web/src/app/[locale]/(static)/blog/_utils/types";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { Link } from "@web/src/i18n/navigation";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { MdChevronLeft, MdChevronRight } from "react-icons/md";

interface Props {
  posts: (BlogCollectionItem & { slug: string; title: string })[];
  locale: string;
  viewAllLabel: string;
}

export default function LatestBlogsSectionCarousel({
  posts,
  locale,
  viewAllLabel,
}: Props) {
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
    setIsAtEnd(normalizedScroll >= maxScroll - 1);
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
    <div className="flex flex-col gap-6">
      <div className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-2 z-30 grid">
          <div className="invisible w-full sm:w-72 lg:w-95 aspect-video" />
          <Button
            onPress={() => scroll("left")}
            className="pointer-events-auto absolute top-1/2 -translate-y-1/2 inset-s-3 lg:-inset-s-14 h-10 w-10 bg-[#23283A]/80 backdrop-blur-sm lg:bg-[#23283A] lg:backdrop-blur-none rounded-md flex items-center justify-center cursor-pointer hover:bg-[#2a3044] transition-colors"
            isIconOnly
            isDisabled={isAtStart}
            aria-label="Previous articles"
          >
            <MdChevronLeft className="rtl:rotate-180" size={24} />
          </Button>
          <Button
            onPress={() => scroll("right")}
            className="pointer-events-auto absolute top-1/2 -translate-y-1/2 inset-e-3 lg:-inset-e-14 h-10 w-10 bg-[#23283A]/80 backdrop-blur-sm lg:bg-[#23283A] lg:backdrop-blur-none rounded-md flex items-center justify-center cursor-pointer hover:bg-[#2a3044] transition-colors"
            isIconOnly
            isDisabled={isAtEnd}
            aria-label="Next articles"
          >
            <MdChevronRight className="rtl:rotate-180" size={24} />
          </Button>
        </div>

        {/* Items carousel */}
        <div
          ref={scrollRef}
          className="max-w-full overflow-x-auto overflow-y-clip snap-x snap-mandatory scrollbar-none"
        >
          <div className="flex gap-5 py-2">
            {posts.map((post) => (
              <article
                key={post.sys.id}
                className="group relative w-full sm:w-72 lg:w-95 shrink-0 snap-start transition-transform duration-300 hover:-translate-y-1"
              >
                {/* Image */}
                <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-white/10 group-hover:border-accent/30 transition-colors duration-300 mb-4 bg-white/5">
                  {post.image?.url ? (
                    <Image
                      fill
                      alt={post.image.title || post.title}
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      sizes="(min-width: 1024px) 380px, (min-width: 640px) 288px, 100vw"
                      src={post.image.url}
                    />
                  ) : (
                    <div className="absolute inset-0 bg-white/5" />
                  )}
                </div>

                {/* Meta */}
                <div className="flex items-center gap-1.5 text-xs text-white/40 mb-2">
                  {post.sys.firstPublishedAt && (
                    <time dateTime={String(post.sys.firstPublishedAt)}>
                      {new Date(post.sys.firstPublishedAt).toLocaleDateString(
                        locale,
                        {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        },
                      )}
                    </time>
                  )}
                  {post.sys.firstPublishedAt && post.author?.name && (
                    <span className="text-white/20">•</span>
                  )}
                  {post.author?.name && <span>{post.author.name}</span>}
                </div>

                {/* Title */}
                <h3 className="font-bold text-base leading-snug mb-2">
                  {/* Stretched link: the anchor text is the title only, but the whole card is clickable */}
                  <Link
                    href={{
                      pathname: "/blog/[slug]",
                      params: { slug: post.slug },
                    }}
                    className="block text-white line-clamp-2 group-hover:text-accent-hover transition-colors duration-300 after:absolute after:inset-0 after:z-20"
                  >
                    {post.title}
                  </Link>
                </h3>

                {/* Description */}
                {post.description && (
                  <p className="text-white/40 text-sm leading-relaxed line-clamp-2">
                    {post.description}
                  </p>
                )}
              </article>
            ))}
          </div>
        </div>
      </div>

      {/* View All */}
      <Link
        href="/blog"
        className="group self-center flex items-center gap-2 px-6 py-2.5 rounded-lg border border-white/10 text-white/60 hover:text-white hover:border-white/20 transition-all duration-300 text-sm font-medium"
      >
        {viewAllLabel}
        <svg
          className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <title>Arrow right</title>
          <path
            d="M14 5l7 7m0 0l-7 7m7-7H3"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
          />
        </svg>
      </Link>
    </div>
  );
}
