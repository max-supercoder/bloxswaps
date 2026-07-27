"use client";

import type { Toast, ToastTone } from "@botops/src/stores/overlays";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import { cn } from "@heroui/react";
import type { Icon } from "@phosphor-icons/react";
import {
  CheckCircleIcon,
  PaperPlaneTiltIcon,
  WarningIcon,
  WarningOctagonIcon,
} from "@phosphor-icons/react";

const TONE: Record<ToastTone, { icon: Icon; rail: string; ink: string }> = {
  info: {
    icon: PaperPlaneTiltIcon,
    rail: "border-l-accent",
    ink: "text-accent",
  },
  success: {
    icon: CheckCircleIcon,
    rail: "border-l-success",
    ink: "text-success",
  },
  warning: { icon: WarningIcon, rail: "border-l-warning", ink: "text-warning" },
  danger: {
    icon: WarningOctagonIcon,
    rail: "border-l-danger",
    ink: "text-danger",
  },
};

function ToastCard({ toast }: { toast: Toast }) {
  const { icon: ToastIcon, rail, ink } = TONE[toast.tone];

  return (
    <div
      className={cn(
        "pointer-events-auto flex animate-bo-pop gap-2.5 rounded-md border border-border border-l-[3px] bg-surface px-3 py-2.5 shadow-lg",
        rail,
      )}
    >
      <ToastIcon className={cn("mt-px flex-none", ink)} size={15} />
      <div className="min-w-0">
        <div className="text-[11.5px] font-semibold">{toast.title}</div>
        <div
          className={cn(
            "mt-px text-[11px] leading-[1.45] text-muted",
            // A copy that never reached the clipboard leaves its text selectable to grab by hand
            toast.selectable && "cursor-text select-all break-all font-mono",
          )}
        >
          {toast.body}
        </div>
      </div>
    </div>
  );
}

export function Toaster() {
  const toasts = useOverlaysStore((state) => state.toasts);

  // <output> is role="status" natively. The region stays mounted even when empty, so a screen
  // reader has something to announce additions into.
  return (
    <output
      aria-live="polite"
      className="pointer-events-none fixed right-[18px] bottom-[18px] z-40 flex w-[330px] flex-col gap-2"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} />
      ))}
    </output>
  );
}
