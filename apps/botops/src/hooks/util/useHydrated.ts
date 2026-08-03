"use client";

import { useEffect, useState } from "react";

// localStorage and the wall clock do not exist on the server — gate anything reading them on this
export const useHydrated = () => {
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => setHydrated(true), []);

  return hydrated;
};
