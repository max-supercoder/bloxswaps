"use client";

import { cn } from "@heroui/react";
import { ArrowsClockwiseIcon } from "@phosphor-icons/react";

export default function LoadMoreButton({
  className,
  label,
  onPress,
}: {
  className?: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <button
      className={cn(
        "flex shrink-0 items-center justify-center gap-2 rounded-[18px] bg-grad-1 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-surface-secondary",
        className,
      )}
      type="button"
      onClick={onPress}
    >
      <ArrowsClockwiseIcon aria-hidden className="text-muted/72" size={16} />
      {label}
    </button>
  );
}
