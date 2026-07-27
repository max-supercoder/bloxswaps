"use client";

import { cn } from "@heroui/react";
import { CaretUpDownIcon, CaretUpIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

// Below this the dense tracks crush, so every table scrolls sideways instead
const TABLE_MIN_WIDTH_PX = 1030;

interface DataTableProps {
  children: ReactNode;
  ariaLabel: string;
  // Zebra rows are an operator preference, off unless asked for
  stripe?: boolean;
  minWidthPx?: number;
  className?: string;
}

export function DataTable({
  children,
  ariaLabel,
  stripe,
  minWidthPx = TABLE_MIN_WIDTH_PX,
  className,
}: DataTableProps) {
  return (
    <section
      aria-label={ariaLabel}
      className={cn(
        "group/table overflow-x-auto rounded-lg border border-border bg-overlay",
        className,
      )}
      data-stripe={stripe ? "on" : "off"}
    >
      <div style={{ minWidth: minWidthPx }}>{children}</div>
    </section>
  );
}

interface DataTableHeaderProps {
  children: ReactNode;
  columns: string;
}

export function DataTableHeader({ children, columns }: DataTableHeaderProps) {
  return (
    <div
      className="sticky top-0 z-10 grid h-[34px] items-center gap-2 border-b border-separator bg-[color:color-mix(in_oklab,var(--surface)_55%,var(--overlay))] px-3 text-[10px] font-semibold uppercase tracking-[0.06em] text-muted"
      style={{ gridTemplateColumns: columns }}
    >
      {children}
    </div>
  );
}

interface DataTableBodyProps {
  children: ReactNode;
  className?: string;
}

// Rows live in their own element so the zebra `even:` count starts at the first row,
// not at the header. It also takes the max-height when a screen caps the scroll.
export function DataTableBody({ children, className }: DataTableBodyProps) {
  return <div className={className}>{children}</div>;
}

interface DataTableRowProps {
  children: ReactNode;
  columns: string;
  selected?: boolean;
  className?: string;
}

export function DataTableRow({
  children,
  columns,
  selected,
  className,
}: DataTableRowProps) {
  return (
    <div
      className={cn(
        "grid min-h-row items-center gap-2 border-b border-[color:color-mix(in_oklab,var(--separator)_42%,transparent)] px-3 text-row transition-colors duration-fast ease-brand hover:bg-[color:color-mix(in_oklab,var(--surface)_55%,transparent)]",
        selected &&
          "bg-[color:color-mix(in_oklab,var(--accent)_10%,transparent)]",
        !selected && "group-data-[stripe=on]/table:even:bg-white/[0.014]",
        className,
      )}
      data-row
      style={{ gridTemplateColumns: columns }}
    >
      {children}
    </div>
  );
}

interface DataTableSortButtonProps {
  children: ReactNode;
  // null while the table is sorted by another column
  direction: "ascending" | "descending" | null;
  onSort: () => void;
}

export function DataTableSortButton({
  children,
  direction,
  onSort,
}: DataTableSortButtonProps) {
  return (
    <button
      className="flex cursor-pointer items-center gap-1 justify-self-start transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]"
      data-btn
      onClick={onSort}
      type="button"
    >
      {children}
      {/* Without a columnheader role there is no aria-sort, so the state rides in the name */}
      <span className="sr-only">
        {direction === null ? "not sorted" : `sorted ${direction}`}
      </span>
      {direction === null ? (
        <CaretUpDownIcon aria-hidden className="size-3 text-muted/60" />
      ) : (
        <CaretUpIcon
          aria-hidden
          className={cn("size-3", direction === "descending" && "rotate-180")}
        />
      )}
    </button>
  );
}
