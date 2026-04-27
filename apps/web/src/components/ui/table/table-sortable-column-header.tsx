"use client";

import { cn } from "@heroui/react";
import { CaretUpDownIcon, CaretUpIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

interface TableSortableColumnHeaderProps {
  children: ReactNode;
  sortDirection?: "ascending" | "descending";
}

export function TableSortableColumnHeader({
  children,
  sortDirection,
}: TableSortableColumnHeaderProps) {
  return (
    <span className="flex items-center justify-between gap-2">
      <span>{children}</span>
      {sortDirection ? (
        <CaretUpIcon
          className={cn(
            "size-3 shrink-0 transform transition-transform duration-100 ease-out",
            sortDirection === "descending" && "rotate-180",
          )}
          weight="bold"
        />
      ) : (
        <CaretUpDownIcon
          aria-hidden
          className="size-3 shrink-0 text-foreground/30"
          weight="bold"
        />
      )}
    </span>
  );
}
