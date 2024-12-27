'use client';

import { AnimatePresence } from 'framer-motion';
import { usePathname } from 'next/navigation';

import TransitionLayout from './TransitionLayout';

export default function LayoutContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <AnimatePresence mode="wait">
      <div
        key={pathname}
        id='bodyContainer'
        className='min-h-[calc(100dvh-48px)] w-full relative z-10 pt-16'
      >
        <TransitionLayout>{children}</TransitionLayout>
      </div>
    </AnimatePresence>
  );
} 