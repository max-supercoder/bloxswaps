"use client";

import { useEffect, useState } from "react";

// Adjusted breakpoints for more standard device sizes
const BREAKPOINTS = {
  MOBILE: 768, // Standard mobile breakpoint (covers phones in landscape)
  TABLET: 1024, // Standard tablet breakpoint
} as const;

type DeviceType = "mobile" | "tablet" | "desktop";

// Helper function to determine device type using both width and user agent.
// This logic now runs safely on the client side.
function determineDeviceType(): DeviceType {
  const width = window.innerWidth;
  const ua = navigator.userAgent;

  // Use regex to identify tablets, similar to the original middleware logic.
  // This helps correctly identify devices like iPads.
  const isTabletUA = /(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(
    ua,
  );

  // If screen width is very small, it's definitely a mobile device.
  if (width < BREAKPOINTS.MOBILE) {
    return "mobile";
  }

  // If the user agent identifies it as a tablet, or the width is in the tablet range,
  // classify it as a tablet.
  if (isTabletUA || width < BREAKPOINTS.TABLET) {
    return "tablet";
  }

  // Otherwise, it's a desktop.
  return "desktop";
}

export function useDeviceType(): DeviceType | undefined {
  const [currentDeviceType, setCurrentDeviceType] = useState<
    DeviceType | undefined
  >(undefined);

  useEffect(() => {
    // This check ensures the device detection logic only runs in the browser.
    if (typeof window === "undefined") {
      return;
    }

    const calculateAndSetCurrentDeviceType = () => {
      const newDeviceType = determineDeviceType();
      // Only update state if the device type has changed to avoid unnecessary re-renders.
      setCurrentDeviceType((prev) =>
        prev === newDeviceType ? prev : newDeviceType,
      );
    };

    calculateAndSetCurrentDeviceType(); // Set the initial device type

    window.addEventListener("resize", calculateAndSetCurrentDeviceType);
    return () =>
      window.removeEventListener("resize", calculateAndSetCurrentDeviceType);
  }, []); // Empty dependency array ensures this runs once after the component mounts

  return currentDeviceType;
}

// True when the primary input is touch (pointer: coarse) or the viewport is
// narrower than the mobile breakpoint. Use this for *interaction* decisions
// (tap vs hover, popovers, on-screen stepper). Use useDeviceType when you
// need a layout breakpoint.
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const widthQuery = window.matchMedia(
      `(max-width: ${BREAKPOINTS.MOBILE - 1}px)`,
    );
    const pointerQuery = window.matchMedia("(pointer: coarse)");

    const check = () => setIsMobile(widthQuery.matches || pointerQuery.matches);

    check();
    widthQuery.addEventListener("change", check);
    pointerQuery.addEventListener("change", check);

    return () => {
      widthQuery.removeEventListener("change", check);
      pointerQuery.removeEventListener("change", check);
    };
  }, []);

  return isMobile;
}
