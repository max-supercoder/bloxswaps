"use client";

import { EASE_BRAND } from "@botops/src/constants/motion";
import { motion } from "motion/react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Keyed on the route so the entrance replays on every navigation. It lives here rather than in each
// page so the eight screens don't hand-roll the same rise, and so `children` stays server-rendered.
export function ScreenTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <motion.div
      key={pathname}
      animate={{ opacity: 1, y: 0 }}
      initial={{ opacity: 0, y: 6 }}
      transition={{ duration: 0.32, ease: EASE_BRAND }}
    >
      {children}
    </motion.div>
  );
}
