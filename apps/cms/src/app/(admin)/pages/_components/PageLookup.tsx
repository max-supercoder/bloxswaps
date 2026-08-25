"use client";

import { FIELD_INPUT_CLASS } from "@cms/constants/admin";
import { CMS_PAGE_SHORTCUTS } from "@cms/constants/pages";
import { Button, cn } from "@heroui/react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Takes a pasted address rather than a free-text path. The registry behind `resolveCmsPage` is
 * what stops a typo creating a page whose copy nothing would ever render, so the shortcuts are
 * there to make the common case not involve typing at all.
 */
export function PageLookup({ url }: { url: string }) {
  const router = useRouter();
  const [input, setInput] = useState(url);

  const open = (value: string) =>
    router.push(`/pages?url=${encodeURIComponent(value)}` as Route);

  return (
    <div className="flex flex-col gap-2.5">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (input.trim()) open(input.trim());
        }}
      >
        <input
          className={cn(FIELD_INPUT_CLASS, "flex-1")}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Paste a page URL, e.g. bloxswaps.com/pt/mm2-values"
          value={input}
        />
        <Button size="sm" type="submit">
          Open
        </Button>
      </form>

      <div className="flex flex-wrap gap-1.5">
        {CMS_PAGE_SHORTCUTS.map((shortcut) => (
          <button
            className={cn(
              "rounded-full border border-border/50 px-2.5 py-1 font-bold text-[11px] transition-colors",
              url === shortcut.pattern
                ? "border-accent/40 bg-accent/10 text-accent"
                : "text-foreground/60 hover:bg-surface/60",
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
    </div>
  );
}
