'use client';

import { useEffect, useState } from 'react';

const MOBILE_BREAKPOINT = 1367;

export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    // Check if window is defined (for SSR)
    if (typeof window === 'undefined') {
      return;
    }

    const checkMobile = () => setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);

    // Initial check
    checkMobile();

    // Listen for resize events
    window.addEventListener('resize', checkMobile);

    // Cleanup listener on component unmount
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  return isMobile;
}
