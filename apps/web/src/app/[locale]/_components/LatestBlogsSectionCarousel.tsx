"use client";

import { Link } from "@web/src/i18n/navigation";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

interface Post {
  sys: { id: string; firstPublishedAt?: string | null };
  slug: string;
  title: string;
  description?: string | null;
  image?: { url?: string | null; title?: string | null } | null;
  author?: { name?: string | null } | null;
}

interface Props {
  posts: Post[];
  locale: string;
  viewAllLabel: string;
}

const GAP = 20;

function getConfig(windowWidth: number): {
  cardsPerView: number;
  cardWidth: number;
} {
  if (windowWidth >= 1024) return { cardsPerView: 3, cardWidth: 380 };
  if (windowWidth >= 640) return { cardsPerView: 2, cardWidth: 340 };
  return { cardsPerView: 1, cardWidth: Math.min(windowWidth - 96, 380) };
}

function ChevronLeft() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <title>Previous</title>
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <title>Next</title>
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

export default function LatestBlogsSectionCarousel({
  posts,
  locale,
  viewAllLabel,
}: Props) {
  const [config, setConfig] = useState({ cardsPerView: 3, cardWidth: 380 });
  const [currentIndex, setCurrentIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    const update = () => setConfig(getConfig(window.innerWidth));
    update();
    window.addEventListener("resize", update, { passive: true });
    return () => window.removeEventListener("resize", update);
  }, []);

  const { cardsPerView, cardWidth } = config;
  const maxIndex = Math.max(0, posts.length - cardsPerView);
  const canPrev = currentIndex > 0;
  const canNext = currentIndex < maxIndex;

  const go = (dir: 1 | -1) =>
    setCurrentIndex((i) => Math.min(Math.max(i + dir, 0), maxIndex));

  const viewportWidth = cardsPerView * cardWidth + (cardsPerView - 1) * GAP;
  const translateX = currentIndex * (cardWidth + GAP);

  return (
    <div className="flex flex-col items-center gap-8">
      {/* Carousel row */}
      <div className="flex items-center gap-9">
        {/* Left arrow */}
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={!canPrev}
          aria-label="Previous articles"
          className="h-10 w-10 shrink-0 bg-[#23283A] rounded-md flex items-center justify-center text-white transition-colors hover:bg-[#2a3044] disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronLeft />
        </button>

        {/* Viewport — swipeable on touch devices */}
        <div
          className="overflow-hidden"
          style={{ width: `${viewportWidth}px` }}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX;
            if (endX === undefined) return;
            const diff = touchStartX.current - endX;
            if (Math.abs(diff) > 50) go(diff > 0 ? 1 : -1);
            touchStartX.current = null;
          }}
        >
          {/* Track */}
          <div
            className="flex transition-transform duration-300 ease-in-out"
            style={{
              gap: `${GAP}px`,
              transform: `translateX(-${translateX}px)`,
            }}
          >
            {posts.map((post) => (
              <Link
                key={post.sys.id}
                href={{ pathname: "/blog/[slug]", params: { slug: post.slug } }}
                className="group shrink-0 block"
                style={{ width: `${cardWidth}px` }}
              >
                <article className="transition-transform duration-300 group-hover:-translate-y-1">
                  {/* Image */}
                  <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-white/10 group-hover:border-primary-500/30 transition-colors duration-300 mb-4 bg-white/5">
                    {post.image?.url ? (
                      <Image
                        fill
                        alt={post.image.title || post.title}
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                        sizes={`${cardWidth}px`}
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
                  <h3 className="font-bold text-white text-base leading-snug line-clamp-2 group-hover:text-primary-400 transition-colors duration-300 mb-2">
                    {post.title}
                  </h3>

                  {/* Description */}
                  {post.description && (
                    <p className="text-white/40 text-sm leading-relaxed line-clamp-2">
                      {post.description}
                    </p>
                  )}
                </article>
              </Link>
            ))}
          </div>
        </div>

        {/* Right arrow */}
        <button
          type="button"
          onClick={() => go(1)}
          disabled={!canNext}
          aria-label="Next articles"
          className="h-10 w-10 shrink-0 bg-[#23283A] rounded-md flex items-center justify-center text-white transition-colors hover:bg-[#2a3044] disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronRight />
        </button>
      </div>

      {/* View All */}
      <Link
        href="/blog"
        className="group flex items-center gap-2 px-6 py-2.5 rounded-lg border border-white/10 text-white/60 hover:text-white hover:border-white/20 transition-all duration-300 text-sm font-medium"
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
