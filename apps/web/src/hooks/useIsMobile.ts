'use client';

import { useEffect, useState } from 'react';

// Breakpoints based on common device sizes
const BREAKPOINTS = {
  MOBILE: 640, // Phones
  TABLET: 1024, // Tablets & iPads
  DESKTOP: 1280, // Larger screens
} as const;

type DeviceType = 'mobile' | 'tablet' | 'desktop';

function getServerDeviceType(): DeviceType {
  // Only runs on client
  if (typeof window === 'undefined') return 'desktop'; // Should not be hit client-side post-mount

  // Get the device type from response headers (set by middleware)
  const deviceType = document
    .querySelector('meta[name="x-device-type"]')
    ?.getAttribute('content') as DeviceType;
  return deviceType || 'desktop'; // Default to desktop if meta tag is missing or has no content
}

// Helper function to determine device type based on width
function getDeviceTypeFromWidth(width: number): DeviceType {
  if (width < BREAKPOINTS.MOBILE) return 'mobile';
  if (width < BREAKPOINTS.TABLET) return 'tablet';
  return 'desktop';
}

export function useDeviceType(): DeviceType {
  // Initialize state with 'mobile' for SSR and the very first client render pass.
  const [currentDeviceType, setCurrentDeviceType] = useState<DeviceType>('mobile');
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true); // Mark that the component has mounted and useEffect is running.

    // Capture the server-provided type ONCE after mount. This is our ground truth from server.
    const serverInitialHint = getServerDeviceType();

    const calculateAndSetCurrentDeviceType = () => {
      const widthType = getDeviceTypeFromWidth(window.innerWidth);
      let typeToSet: DeviceType;

      if (serverInitialHint === 'tablet') {
        // If server (e.g. UA sniffing for iPad) says it's a tablet, trust it.
        // Window size doesn't change the fundamental nature of the device.
        typeToSet = 'tablet';
      } else if (serverInitialHint === 'desktop') {
        // Server identified it as a desktop.
        // If window is sized like a mobile, render as tablet (more graceful for narrow desktop windows).
        // Otherwise, respect the width-based type (tablet or desktop).
        if (widthType === 'mobile') {
          typeToSet = 'tablet';
        } else {
          typeToSet = widthType; // This will be 'tablet' or 'desktop'
        }
      } else {
        // serverInitialHint was 'mobile' or meta tag was missing (serverInitialHint defaults to 'desktop')
        // If server hint was mobile, or if it was a default (e.g. missing meta tag),
        // then current window width is the best determinant.
        typeToSet = widthType;
      }

      // Only update state if it actually changes to prevent unnecessary re-renders
      setCurrentDeviceType((prev) => (prev === typeToSet ? prev : typeToSet));
    };

    calculateAndSetCurrentDeviceType(); // Initial determination after mount

    window.addEventListener('resize', calculateAndSetCurrentDeviceType);
    return () => window.removeEventListener('resize', calculateAndSetCurrentDeviceType);
  }, []); // Empty dependency array ensures this runs once on mount

  // For SSR and the first client-render pass (before useEffect runs and hasMounted is true),
  // return 'mobile'. This ensures mobile-first rendering approach.
  if (!hasMounted) {
    return 'mobile';
  }

  return currentDeviceType;
}

// For backward compatibility
export function useIsMobile(): boolean {
  const deviceType = useDeviceType();
  return deviceType === 'mobile' || deviceType === 'tablet';
}
