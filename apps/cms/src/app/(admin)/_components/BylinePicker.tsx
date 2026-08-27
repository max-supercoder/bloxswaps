"use client";

import type { Author } from "@cms/generated/client";
import type { AdminAuthorOption } from "@cms/lib/admin/posts";
import { cn } from "@heroui/react";
import { CheckIcon } from "@phosphor-icons/react";

const initials = (name: Author["name"]) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

/**
 * Byline order is selection order, and the first pick is the lead author. That was previously a
 * sentence next to a column of checkboxes; here the rows carry their own position, so the claim is
 * something the screen shows rather than something a label asserts.
 */
export function BylinePicker({
  authors,
  onChange,
  selected,
}: {
  authors: AdminAuthorOption[];
  onChange: (authorIds: Author["id"][]) => void;
  selected: Author["id"][];
}) {
  const toggle = (authorId: Author["id"]) =>
    onChange(
      selected.includes(authorId)
        ? selected.filter((id) => id !== authorId)
        : [...selected, authorId],
    );

  if (authors.length === 0)
    return (
      <p className="text-foreground/40 text-xs">
        No authors exist yet. Every post carries a byline, so one has to be
        added before a post can be created.
      </p>
    );

  return (
    <div className="flex flex-col gap-1.5">
      {authors.map((author) => {
        const position = selected.indexOf(author.id);
        const isSelected = position >= 0;

        return (
          <button
            className={cn(
              "flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors",
              isSelected
                ? "border-accent/40 bg-accent/10"
                : "border-border/40 hover:border-border/70 hover:bg-surface/40",
            )}
            key={author.id}
            onClick={() => toggle(author.id)}
            type="button"
          >
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full font-bold text-[10px]",
                isSelected
                  ? "bg-accent text-accent-foreground"
                  : "bg-surface-tertiary text-foreground/60",
              )}
            >
              {isSelected ? (
                <CheckIcon size={12} weight="bold" />
              ) : (
                initials(author.name)
              )}
            </span>

            <span className="min-w-0 flex-1 truncate font-medium text-foreground text-xs">
              {author.name}
            </span>

            {position === 0 && (
              <span className="shrink-0 rounded-full bg-accent/15 px-1.5 py-px font-bold text-[9px] text-accent uppercase tracking-wider">
                Lead
              </span>
            )}
            {position > 0 && (
              <span className="shrink-0 font-bold text-[10px] text-foreground/35 tabular-nums">
                {position + 1}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
