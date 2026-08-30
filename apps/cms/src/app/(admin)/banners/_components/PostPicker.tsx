"use client";

import { searchPostsAction } from "@cms/app/(admin)/banners/actions";
import { FIELD_INPUT_CLASS } from "@cms/constants/admin";
import type { Post } from "@cms/generated/client";
import { XIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

export interface PickedPost {
  id: Post["id"];
  title: string;
}

/// Long enough that the first keystroke does not fire a query, short enough that the results feel
/// like they belong to what is on screen.
const SEARCH_DEBOUNCE_MS = 250;

/**
 * Picks the posts a banner runs in. Searched on the server rather than loaded whole — there are
 * hundreds of posts and this is a picker, not a catalogue.
 */
export function PostPicker({
  onChange,
  selected,
}: {
  onChange: (posts: PickedPost[]) => void;
  selected: PickedPost[];
}) {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<PickedPost[]>([]);

  useEffect(() => {
    if (!term.trim()) {
      setResults([]);
      return;
    }

    // Cancelled on the next keystroke, so a slow query cannot land after a newer one.
    let isCurrent = true;
    const timer = setTimeout(async () => {
      const found = await searchPostsAction(term.trim());
      if (isCurrent) setResults(found);
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [term]);

  const add = (post: PickedPost) => {
    if (!selected.some((chosen) => chosen.id === post.id))
      onChange([...selected, post]);
    setTerm("");
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="font-bold text-[11px] text-foreground/50 uppercase tracking-wider">
        Runs in
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((post) => (
            <span
              className="flex max-w-full items-center gap-1.5 rounded-md bg-surface px-2 py-1 text-foreground/80 text-xs"
              key={post.id}
            >
              <span className="truncate">{post.title}</span>
              <button
                aria-label={`Remove ${post.title}`}
                className="shrink-0 text-foreground/40 transition-colors hover:text-danger"
                onClick={() =>
                  onChange(selected.filter((chosen) => chosen.id !== post.id))
                }
                type="button"
              >
                <XIcon size={11} weight="bold" />
              </button>
            </span>
          ))}
        </div>
      )}

      <input
        aria-label="Search posts"
        className={FIELD_INPUT_CLASS}
        onChange={(event) => setTerm(event.target.value)}
        placeholder="Search posts to add"
        value={term}
      />

      {term.trim() && (
        <div className="flex flex-col gap-1 rounded-md border border-border/40 bg-background/40 p-1.5">
          {results.length === 0 && (
            <span className="px-2 py-1 text-[11px] text-foreground/30">
              No posts match.
            </span>
          )}
          {results.map((post) => (
            <button
              className="truncate rounded px-2 py-1 text-left text-foreground/70 text-xs transition-colors hover:bg-surface hover:text-foreground"
              key={post.id}
              onClick={() => add(post)}
              type="button"
            >
              {post.title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
