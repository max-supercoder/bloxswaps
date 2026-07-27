"use client";

import { useEffect, useState } from "react";

// Preferences come from localStorage and the feed clock from a wall clock, so neither exists on the
// server. Anything read from them renders only once this flips, instead of mismatching hydration.
export const useHydrated = () => {
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => setHydrated(true), []);

  return hydrated;
};
