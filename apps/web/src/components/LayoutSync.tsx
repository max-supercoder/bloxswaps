'use client';

import { usePathname } from 'next/navigation';
import * as React from 'react';

import TransitionLayout from './TransitionLayout';

interface LayoutContentProps {
  children: React.ReactNode;
}

export default function LayoutContent({ children }: LayoutContentProps) {
  const pathname = usePathname();

  return (
    <div
      key={pathname}
      className="h-[calc(100dvh-4rem)] lg:h-full md:min-h-[calc(100dvh-4rem)] w-full relative z-10 pt-16"
      id="bodyContainer"
    >
      <TransitionLayout>{children}</TransitionLayout>
    </div>
  );
}
