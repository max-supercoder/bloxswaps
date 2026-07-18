import { cn } from "@heroui/react";
import { CaretDownIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { useState } from "react";
import { BotTradeList } from "./BotTradeList";
import type { DecoratedLeg, LegActionProps } from "./types";

// A finished group (completed or cancelled legs) tucked below the active legs: a full-width,
// status-tinted bar that expands to show the rows.
export function FinishedLegsSection({
  rows,
  icon,
  label,
  barClassName,
  ...listProps
}: {
  rows: DecoratedLeg[];
  icon: ReactNode;
  // Spelled-out status word ("completed" / "cancelled"); the count comes from rows.
  label: string;
  // Status tint for the toggle bar (background + border + hover).
  barClassName: string;
} & LegActionProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="mt-2">
      <button
        aria-expanded={isOpen}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors",
          barClassName,
        )}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className="flex items-center gap-2">
          {icon}
          <span>
            <span className="tabular-nums text-white/90">{rows.length}</span>{" "}
            <span className="text-white/55">{label}</span>
          </span>
        </span>
        <CaretDownIcon
          className={cn(
            "text-white/40 transition-transform duration-200 motion-reduce:transition-none",
            isOpen && "rotate-180",
          )}
          size={14}
          weight="bold"
        />
      </button>
      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none",
          isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden" inert={!isOpen}>
          <div className="pt-2 opacity-60">
            <BotTradeList rows={rows} sortable={false} {...listProps} />
          </div>
        </div>
      </div>
    </div>
  );
}
