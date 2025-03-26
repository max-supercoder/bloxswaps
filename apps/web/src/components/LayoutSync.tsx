'use client';

import TransitionLayout from './TransitionLayout';

interface LayoutContentProps {
  children: React.ReactNode;
}

export default function LayoutContent({ children }: LayoutContentProps) {
  return (
    <div
      className="h-[calc(100dvh-4rem)] lg:h-full md:min-h-[calc(100dvh-4rem)] w-full relative z-10 pt-16"
      id="bodyContainer"
    >
      <TransitionLayout>{children}</TransitionLayout>
    </div>
  );
}
