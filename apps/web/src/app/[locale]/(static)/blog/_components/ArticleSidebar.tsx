"use client";

import type { ReactNode } from "react";
import { useEffect, useRef } from "react";

// Clears the fixed header when the sidebar is pinned to the viewport top
const HEADER_OFFSET = 96;
// Breathing room between the sidebar's bottom edge and the viewport bottom
const BOTTOM_GAP = 32;
// Matches the xl breakpoint the two-column layout starts at
const DESKTOP = "(min-width: 1280px)";

interface ArticleSidebarProps {
  children: ReactNode;
  articleId: string;
}

/**
 * Sticky sidebar that follows the scroll direction: scrolling down drags its
 * `top` negative until the last card rests on the viewport bottom, scrolling
 * back up returns it to the header offset. A sidebar taller than the viewport
 * therefore stays pinned in both directions without an inner scrollbar.
 */
export function ArticleSidebar({ children, articleId }: ArticleSidebarProps) {
  const slotRef = useRef<HTMLElement>(null);
  const pinnedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const slot = slotRef.current;
    const pinned = pinnedRef.current;
    const article = document.getElementById(articleId);
    if (!slot || !pinned || !article) return;

    const desktop = window.matchMedia(DESKTOP);
    let articleHeight = article.offsetHeight;
    let pinnedHeight = pinned.offsetHeight;
    let lastY = window.scrollY;
    let top = HEADER_OFFSET;
    let frame = 0;

    const apply = () => {
      frame = 0;

      if (!desktop.matches) {
        slot.style.height = "";
        pinned.style.top = "";
        return;
      }

      // The travel range is the slot's own height, never the grid row's, so the
      // article's bottom edge can't clamp the pinned block.
      slot.style.height = `${Math.max(articleHeight, pinnedHeight)}px`;

      const y = window.scrollY;
      // Sidebars that fit the viewport never travel — minTop stays at the offset
      const minTop = Math.min(
        HEADER_OFFSET,
        window.innerHeight - pinnedHeight - BOTTOM_GAP,
      );
      top = Math.min(HEADER_OFFSET, Math.max(minTop, top - (y - lastY)));
      lastY = y;
      pinned.style.top = `${top}px`;
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };

    const observer = new ResizeObserver(() => {
      articleHeight = article.offsetHeight;
      pinnedHeight = pinned.offsetHeight;
    });
    observer.observe(article);
    observer.observe(pinned);

    const onResize = () => {
      articleHeight = article.offsetHeight;
      pinnedHeight = pinned.offsetHeight;
      schedule();
    };

    apply();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    desktop.addEventListener("change", onResize);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
      desktop.removeEventListener("change", onResize);
    };
  }, [articleId]);

  return (
    <aside ref={slotRef} className="mt-12 xl:mt-0 xl:self-start">
      <div ref={pinnedRef} className="flex flex-col gap-5 xl:sticky xl:top-24">
        {children}
      </div>
    </aside>
  );
}
