'use client';

import { usePathname } from 'next/navigation';

import TransitionLayout from './TransitionLayout';

export default function LayoutContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div
      key={pathname}
      className="min-h-[calc(100dvh-48px)] w-full relative z-10 pt-16"
      id="bodyContainer"
    >
      <TransitionLayout>{children}</TransitionLayout>
    </div>
  );
}
