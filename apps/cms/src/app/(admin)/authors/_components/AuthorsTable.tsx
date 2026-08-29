"use client";

import type { AdminAuthor } from "@cms/lib/admin/authors";
import { Card, cn } from "@heroui/react";
import { useState } from "react";
import { AuthorEditor } from "./AuthorEditor";
import { DeleteAuthorButton } from "./DeleteAuthorButton";

// Same column vocabulary as the post list, because two lists in one tool that disagree about how
// a list looks is a defect, not a style — including the minmax(0,…): a bare `fr` is really
// minmax(auto,…), which refuses to shrink past its content, so a narrow window made the row overlap
// itself instead of truncating. The floor keeps the columns readable and the Card scrolls to them.
const GRID =
  "grid min-w-[40rem] grid-cols-[minmax(0,1.8fr)_minmax(0,1.1fr)_minmax(0,1.3fr)_minmax(0,0.5fr)_auto] items-center gap-3";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((word) => word[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

export function AuthorsTable({
  authors,
  soleBylines,
}: {
  authors: AdminAuthor[];
  soleBylines: Record<string, number>;
}) {
  // One at a time: two open editors on one page means two competing save buttons.
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <Card className="overflow-x-auto border border-border/30 bg-overlay">
      <div
        className={cn(
          GRID,
          "border-border/30 border-b px-4 py-3 font-bold text-[11px] text-foreground/50 uppercase tracking-wider",
        )}
      >
        <div>Author</div>
        <div>Slug</div>
        <div>Title</div>
        <div className="text-right">Posts</div>
        <div className="w-24" />
      </div>

      {authors.length === 0 && (
        <div className="flex flex-col items-center gap-1 px-4 py-12 text-center">
          <p className="font-semibold text-foreground text-sm">
            No authors yet
          </p>
          <p className="max-w-sm text-foreground/50 text-xs">
            Every post carries a byline. Add the people who write them and they
            become selectable in the post editor.
          </p>
        </div>
      )}

      {authors.map((author) => {
        const isOpen = openId === author.id;

        return (
          <div
            className="border-border/20 border-b last:border-b-0"
            key={author.id}
          >
            <div
              className={cn(
                GRID,
                "px-4 py-3 transition-colors",
                isOpen ? "bg-surface/60" : "hover:bg-surface/40",
              )}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-tertiary font-bold text-[11px] text-muted">
                  {author.avatarUrl ? (
                    /* biome-ignore lint/performance/noImgElement: an arbitrary editor-supplied URL */
                    <img
                      alt=""
                      className="size-full object-cover"
                      src={author.avatarUrl}
                    />
                  ) : (
                    initials(author.name)
                  )}
                </span>
                <span className="truncate font-bold text-foreground text-sm">
                  {author.name}
                </span>
              </div>

              <div className="truncate">
                <span className="rounded-md bg-surface px-2 py-0.5 font-mono text-[11px] text-foreground/50">
                  /{author.slug}
                </span>
              </div>

              <div className="truncate text-foreground/70 text-sm">
                {author.title || (
                  <span className="text-foreground/30">No title</span>
                )}
              </div>

              <div className="text-right text-foreground/70 text-sm tabular-nums">
                {author._count.posts}
              </div>

              <div className="flex w-24 items-center justify-end gap-1">
                <button
                  className={cn(
                    "rounded-md px-2.5 py-1.5 font-bold text-xs transition-colors",
                    isOpen
                      ? "bg-surface-tertiary text-foreground"
                      : "text-foreground/70 hover:bg-surface hover:text-foreground",
                  )}
                  onClick={() => setOpenId(isOpen ? null : author.id)}
                  type="button"
                >
                  {isOpen ? "Close" : "Edit"}
                </button>

                <DeleteAuthorButton
                  author={author}
                  postCount={author._count.posts}
                  soleBylineCount={soleBylines[author.id] ?? 0}
                />
              </div>
            </div>

            {/* Not a card: a card inside a card is a structure problem. A recessed region under
                the row reads as "this row, opened" rather than as a second object. */}
            {isOpen && (
              <div className="border-border/20 border-t bg-background/40 px-4 py-4">
                <AuthorEditor author={author} onDone={() => setOpenId(null)} />
              </div>
            )}
          </div>
        );
      })}
    </Card>
  );
}
