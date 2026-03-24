"use client";

import { useBlogAlternatesStore } from "@web/src/stores/blogAlternates";
import { useEffect } from "react";

export default function BlogAlternatesSetter({
  alternates,
}: {
  alternates: Record<string, string>;
}) {
  const { setAlternates, clear } = useBlogAlternatesStore();

  useEffect(() => {
    setAlternates(alternates);
    return () => clear();
  }, [alternates, setAlternates, clear]);

  return null;
}
