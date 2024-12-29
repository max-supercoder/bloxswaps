'use client';

import React from 'react';
import { scan } from 'react-scan';

if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') {
  scan({
    enabled: true,
    log: true, // logs render info to console
  });
}

export function ReactScanInit(): React.ReactNode {
  return null;
} 