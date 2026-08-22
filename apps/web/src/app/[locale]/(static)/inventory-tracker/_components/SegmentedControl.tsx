"use client";

import { cn } from "@heroui/react";
import { motion } from "motion/react";
import { useId } from "react";

type Option<T extends string> = { id: T; label: string };

export default function SegmentedControl<T extends string>({
  ariaLabel,
  className,
  disabledIds,
  onChange,
  options,
  size = "md",
  value,
}: {
  ariaLabel: string;
  className?: string;
  /** Ranges the API can't back yet — shown so the control reads complete, but not pickable. */
  disabledIds?: readonly T[];
  onChange: (id: NoInfer<T>) => void;
  options: readonly Option<T>[];
  size?: "sm" | "md";
  value: T;
}) {
  // Own layout id per instance, or the sliding pills fly between unrelated switchers
  const indicatorId = useId();

  return (
    <fieldset
      className={cn(
        "inline-flex shrink-0 items-center rounded-full bg-tabs-grad",
        size === "sm" ? "gap-1 p-1" : "gap-1.5 p-1.5",
        className,
      )}
    >
      <legend className="sr-only">{ariaLabel}</legend>
      {options.map((option) => {
        const isActive = option.id === value;
        const isDisabled = disabledIds?.includes(option.id) ?? false;
        return (
          <button
            key={option.id}
            aria-pressed={isActive}
            className={cn(
              "relative shrink-0 whitespace-nowrap rounded-full font-semibold transition-[color,background-color,transform] duration-200",
              size === "sm" ? "px-3 py-1 text-[11px]" : "px-4 py-2 text-[13px]",
              isActive && "text-accent-foreground",
              !isActive && isDisabled && "cursor-not-allowed text-white/20",
              !isActive &&
                !isDisabled &&
                "text-white/50 hover:bg-white/6 hover:text-white active:scale-95",
            )}
            disabled={isDisabled}
            type="button"
            onClick={() => onChange(option.id)}
          >
            {isActive ? (
              <motion.span
                className="absolute inset-0 rounded-full bg-red-grad shadow-[0_2px_12px_-2px_rgba(234,56,77,0.55)]"
                layoutId={indicatorId}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            ) : null}
            <span className="relative">{option.label}</span>
          </button>
        );
      })}
    </fieldset>
  );
}
