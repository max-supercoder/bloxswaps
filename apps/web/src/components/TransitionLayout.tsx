'use client';

import PageTransition from '@web/src/components/PageTransition';
import { usePathname } from 'next/navigation';
import { ReactNode, useEffect, useState } from 'react';

interface TransitionLayoutProps {
  children: ReactNode;
}

export default function TransitionLayout({ children }: TransitionLayoutProps) {
  const pathname = usePathname();
  const [isPresent, setIsPresent] = useState(true);

  useEffect(() => {
    setIsPresent(false);
    const timer = setTimeout(() => setIsPresent(true), 50);
    return () => clearTimeout(timer);
  }, [pathname]);

  return (
    <PageTransition key={pathname} isPresent={isPresent}>
      {children}
    </PageTransition>
  );
} 