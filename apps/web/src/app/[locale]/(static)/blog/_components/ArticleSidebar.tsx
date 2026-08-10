"use client";

import type { ReactNode } from "react";
import { useEffect, useRef } from "react";

// Clears the fixed header when the sidebar is pinned to the viewport top
const HEADER_OFFSET = 96;
// Breathing room between the sidebar's bottom edge and the viewport bottom
const BOTTOM_GAP = 32;

export function ArticleSidebar({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const sidebar = ref.current;
    if (!sidebar) return;

    let lastY = window.scrollY;
    let top = HEADER_OFFSET;
    let frame = 0;

    const apply = () => {
      frame = 0;

      const y = window.scrollY;
      const delta = y - lastY;
      lastY = y;

      // Sidebars that fit the viewport never travel — minTop stays at the offset
      const minTop = Math.min(
        HEADER_OFFSET,
        window.innerHeight - sidebar.offsetHeight - BOTTOM_GAP,
      );
      top = Math.min(HEADER_OFFSET, Math.max(minTop, top - delta));
      sidebar.style.top = `${top}px`;
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };

    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <aside
      ref={ref}
      className="mt-12 flex flex-col gap-5 xl:sticky xl:top-24 xl:mt-0 xl:self-start"
    >
      {children}
    </aside>
  );
}
