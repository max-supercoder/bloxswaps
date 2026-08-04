import { cn } from "@heroui/react";
import type { ReactNode } from "react";

interface KpiCardProps {
  label: string;
  // Already formatted by lib/format — the card only sizes and aligns it
  value: string;
  unit?: string;
  note?: string;
  // "Needs a human" is the only tinted card in the band
  tone?: "default" | "danger";
  // The fleet availability strip sits under "Live in lobby" in place of a note
  children?: ReactNode;
}

export function KpiCard({
  label,
  value,
  unit,
  note,
  tone = "default",
  children,
}: KpiCardProps) {
  return (
    <section
      className={cn(
        "rounded-lg border p-pane",
        tone === "default" && "border-border bg-overlay shadow-overlay",
        tone === "danger" &&
          "border-[color:color-mix(in_oklab,var(--danger)_40%,var(--border))] bg-linear-to-b from-[color:color-mix(in_oklab,var(--danger)_9%,var(--overlay))] to-overlay",
      )}
    >
      <div
        className={cn(
          "text-[9.5px] uppercase tracking-[0.08em]",
          tone === "default" && "font-semibold text-muted",
          tone === "danger" && "font-bold text-danger",
        )}
      >
        {label}
      </div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span className="text-[30px] font-bold leading-none tracking-[-0.02em] tabular-nums">
          {value}
        </span>
        {unit && (
          <span className="text-[13px] text-muted tabular-nums">{unit}</span>
        )}
      </div>
      {note && (
        <p className="mt-2.5 text-[11px] leading-[1.4] text-muted">{note}</p>
      )}
      {children && <div className="mt-2.5">{children}</div>}
    </section>
  );
}
