"use client";

import { useCallback, useEffect, useState } from "react";

export default function LatestBlogsSectionArrows({
  containerId,
}: {
  containerId: string;
}) {
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const updateArrows = useCallback(() => {
    const el = document.getElementById(containerId);
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 8);
  }, [containerId]);

  useEffect(() => {
    const el = document.getElementById(containerId);
    if (!el) return;
    updateArrows();
    el.addEventListener("scroll", updateArrows, { passive: true });
    window.addEventListener("resize", updateArrows);
    return () => {
      el.removeEventListener("scroll", updateArrows);
      window.removeEventListener("resize", updateArrows);
    };
  }, [containerId, updateArrows]);

  const scroll = (dir: "left" | "right") => {
    const el = document.getElementById(containerId);
    if (!el) return;
    const flex = el.firstElementChild as HTMLElement | null;
    const card = flex?.firstElementChild as HTMLElement | null;
    const cardWidth = card ? card.offsetWidth + 20 : 360;
    el.scrollBy({
      left: dir === "left" ? -cardWidth : cardWidth,
      behavior: "smooth",
    });
  };

  return (
    <div className="hidden md:flex gap-2 shrink-0">
      <button
        type="button"
        onClick={() => scroll("left")}
        disabled={!canScrollLeft}
        aria-label="Previous articles"
        className="h-10 w-10 bg-[#23283A] rounded-md flex items-center justify-center text-white transition-colors hover:bg-[#2a3044] disabled:opacity-30 disabled:cursor-not-allowed"
      >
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
      </button>
      <button
        type="button"
        onClick={() => scroll("right")}
        disabled={!canScrollRight}
        aria-label="Next articles"
        className="h-10 w-10 bg-[#23283A] rounded-md flex items-center justify-center text-white transition-colors hover:bg-[#2a3044] disabled:opacity-30 disabled:cursor-not-allowed"
      >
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
      </button>
    </div>
  );
}
