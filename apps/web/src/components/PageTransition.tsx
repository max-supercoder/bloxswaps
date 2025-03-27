'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { usePathname } from 'next/navigation';
import { useEffect, useTransition } from 'react';

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [, startTransition] = useTransition();

  useEffect(() => {
    startTransition(() => {
      document.startViewTransition(() => {
        window.scrollTo(0, 0);
      });
    });
  }, [pathname]);

  return (
    <AnimatePresence initial={false} mode="wait">
      <motion.main
        key={pathname}
        animate={{
          opacity: 1,
          y: 0,
          transition: {
            duration: 0.4,
            ease: [0.25, 0.1, 0.25, 1],
          },
        }}
        className="h-[calc(100dvh-4rem)] lg:h-full md:min-h-[calc(100dvh-4rem)] w-full relative z-10 pt-16"
        exit={{
          opacity: 0,
          y: -20,
          transition: {
            duration: 0.3,
            ease: [0.25, 0.1, 0.25, 1],
          },
        }}
        initial={{ opacity: 0, y: 20 }}
      >
        <motion.div
          animate={{
            opacity: 1,
            scale: 1,
            transition: {
              duration: 0.4,
              delay: 0.1,
              ease: [0, 0.71, 0.2, 1.01],
            },
          }}
          exit={{
            opacity: 0,
            scale: 0.95,
            transition: {
              duration: 0.3,
              ease: [0.25, 0.1, 0.25, 1],
            },
          }}
          initial={{ opacity: 0, scale: 0.95 }}
        >
          {children}
        </motion.div>
      </motion.main>
    </AnimatePresence>
  );
}
