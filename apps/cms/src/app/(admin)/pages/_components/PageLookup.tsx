"use client";

import { FIELD_INPUT_CLASS, FIELD_LABEL_CLASS } from "@cms/constants/admin";
import { CMS_PAGE_SHORTCUTS } from "@cms/constants/pages";
import { cn } from "@heroui/react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Takes a pasted address rather than a free-text path. The registry behind `resolveCmsPage` is
 * what stops a typo creating a page whose copy nothing would ever render, so the shortcuts are
 * there to make the common case not involve typing at all.
 *
 * A plain button, not HeroUI's: React Aria adds attributes on the client that the server render
 * does not have, and inside a form that produced a hydration mismatch on this screen.
 */
export function PageLookup({ url }: { url: string }) {
  const router = useRouter();
  const [input, setInput] = useState(url);

  const open = (value: string) =>
    router.push(`/pages?url=${encodeURIComponent(value)}` as Route);

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border/40 bg-surface/30 p-4">
      <span className={FIELD_LABEL_CLASS}>Enter page URL</span>

      <form
        className="flex gap-2.5"
        onSubmit={(event) => {
          event.preventDefault();
          if (input.trim()) open(input.trim());
        }}
      >
        <input
          className={cn(FIELD_INPUT_CLASS, "flex-1")}
          onChange={(event) => setInput(event.target.value)}
          placeholder="bloxswaps.com/mm2-values"
          value={input}
        />
        <button
          className="shrink-0 rounded-md border border-accent bg-accent px-4 py-2.5 font-bold text-accent-foreground text-xs transition-colors hover:bg-accent-hover"
          type="submit"
        >
          Look up
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] text-foreground/35">or jump to</span>
        {CMS_PAGE_SHORTCUTS.map((shortcut) => (
          <button
            className={cn(
              "rounded-md border px-2.5 py-1 font-bold text-[11px] transition-colors",
              url === shortcut.pattern
                ? "border-accent/40 bg-accent/10 text-accent"
                : "border-border/50 text-foreground/60 hover:bg-surface hover:text-foreground/80",
            )}
            key={shortcut.pattern}
            onClick={() => {
              setInput(shortcut.pattern);
              open(shortcut.pattern);
            }}
            type="button"
          >
            {shortcut.label}
          </button>
        ))}
      </div>
    </section>
  );
}
