'use client';

import type React from 'react';
import { scan } from 'react-scan';

if (
  typeof window !== 'undefined' &&
  process.env.NODE_ENV !== 'production' &&
  process.env.NEXT_PUBLIC_REACT_SCAN === 'true'
) {
  scan({
    enabled: true,
    log: true, // logs render info to console
  });
}

export function ReactScanInit(): React.ReactElement | null {
  return null;
}
