"use client";

import { HOST_METRICS_HISTORY_LENGTH } from "@botops/src/constants/emulators";
import type { HostSample } from "@botops/src/types/emulator";
import type { Severity } from "@botops/src/types/severity";
import { cn } from "@heroui/react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  YAxis,
} from "recharts";

// Recharts paints SVG, which cannot read a Tailwind class — these have to be resolved values
const STROKE: Record<Severity, string> = {
  ok: "var(--color-accent)",
  warn: "var(--color-warning)",
  danger: "var(--color-danger)",
  unknown: "var(--color-muted)",
};

const VALUE_CLASS: Record<Severity, string> = {
  ok: "text-foreground",
  warn: "text-warning",
  danger: "text-danger",
  unknown: "text-muted",
};

interface ResourceGraphProps {
  label: string;
  // The series to plot out of each sample — one of HostSample's percentage fields
  field: "cpu" | "memory" | "vram";
  history: HostSample[];
  severity: Severity;
  // The absolute reading, shown beside the percentage: "23.4 / 64 GB", "4771 / 6144 MiB"
  detail?: string;
  note?: string;
}

export function ResourceGraph({
  label,
  field,
  history,
  severity,
  detail,
  note,
}: ResourceGraphProps) {
  const current = history.at(-1)?.[field] ?? null;

  // Pad the left so a short window draws against a full-width axis and grows rightwards, the way
  // Task Manager does, instead of stretching two points across the whole panel.
  const padding = Math.max(0, HOST_METRICS_HISTORY_LENGTH - history.length);
  const points = [
    ...Array.from({ length: padding }, () => ({ [field]: null })),
    ...history,
  ];

  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-semibold text-[11.5px] text-foreground">
          {label}
        </span>
        <span
          className={cn(
            "font-bold text-[13px] tabular-nums",
            VALUE_CLASS[current === null ? "unknown" : severity],
          )}
        >
          {current === null ? "—" : `${Math.round(current)}%`}
        </span>
      </div>

      <div className="mt-1 h-[64px] w-full rounded-[3px] border border-separator bg-surface/40">
        <ResponsiveContainer height="100%" width="100%">
          <AreaChart
            data={points}
            margin={{ bottom: 0, left: 0, right: 0, top: 2 }}
          >
            <CartesianGrid
              stroke="var(--color-separator)"
              strokeOpacity={0.5}
              vertical={false}
            />
            {/* Fixed 0-100 so the line's height means the same thing at every moment and across hosts */}
            <YAxis domain={[0, 100]} hide type="number" />
            <Area
              connectNulls={false}
              dataKey={field}
              dot={false}
              fill={STROKE[severity]}
              fillOpacity={0.18}
              isAnimationActive={false}
              stroke={STROKE[severity]}
              strokeWidth={1.5}
              type="monotone"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-1 flex items-baseline justify-between gap-2 text-[10.5px] text-muted">
        <span className="truncate">{detail}</span>
        {note && <span className="flex-none">{note}</span>}
      </div>
    </div>
  );
}
