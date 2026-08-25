"use client";

import { locales } from "@bloxswaps/common";
import { cn } from "@heroui/react";
import type { Route } from "next";
import { useRouter } from "next/navigation";

/// Its own file because the page is a server component and this needs a router. Every locale is
/// listed, not only the written ones — a missing language is the thing worth seeing.
export function LocaleBar({ current }: { current: string }) {
  const router = useRouter();

  return (
    <div className="flex flex-wrap gap-1">
      {locales.map((locale) => (
        <button
          className={cn(
            "rounded-md px-2 py-1 font-extrabold text-[11px] transition-colors",
            locale === current
              ? "bg-accent/10 text-accent"
              : "text-foreground/50 hover:bg-surface/60",
          )}
          key={locale}
          onClick={() => router.push(`/categories?locale=${locale}` as Route)}
          type="button"
        >
          {locale.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
