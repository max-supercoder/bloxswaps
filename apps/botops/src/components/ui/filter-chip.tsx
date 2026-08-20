"use client";

import type { BotStatus } from "@botops/src/types/bot-status";
import { cn } from "@heroui/react";

interface FilterChipProps {
  label: string;
  // Omitted by chips that pick a mode rather than a subset - those have nothing to count
  count?: number;
  active: boolean;
  onSelect: () => void;
  // Fleet chips carry the status glyph; the event severity chips have none
  status?: BotStatus;
  // Set when the count is structurally 0 — an unexplained 0 reads as "none found"
  unmeasurable?: string;
}

export function FilterChip({
  label,
  count,
  active,
  onSelect,
  status,
  unmeasurable,
}: FilterChipProps) {
  return (
    <button
      aria-pressed={active}
      className={cn(
        "flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[8px] border px-2.5 text-[11.5px] transition-[border-color,filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]",
        !active &&
          "border-border bg-surface hover:border-[color:color-mix(in_oklab,var(--accent)_50%,var(--border))]",
        active &&
          "border-[color:color-mix(in_oklab,var(--accent)_55%,var(--border))] bg-[color:color-mix(in_oklab,var(--accent)_14%,var(--surface))]",
      )}
      data-btn
      data-chip
      onClick={onSelect}
      title={unmeasurable}
      type="button"
    >
      {/* Decorative here — the chip's own label already names the filter */}
      {status && <span aria-hidden data-st={status} />}
      {label}
      {unmeasurable && (
        <>
          <span aria-hidden className="text-muted">
            —
          </span>
          <span className="sr-only">not measured</span>
        </>
      )}
      {!unmeasurable && count !== undefined && (
        <span className="text-muted tabular-nums">{count}</span>
      )}
    </button>
  );
}
