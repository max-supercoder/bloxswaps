"use client";

import { useEffect } from "react";
import { ALL_THEMES, THEME_STORAGE_KEY } from "./themes";

export default function ThemeApplier() {
  useEffect(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && ALL_THEMES.some((t) => t.id === saved)) {
      document.documentElement.setAttribute("data-theme", saved);
    }
  }, []);

  return null;
}
