"use client";

import { CAPACITY_AXIS_LABEL } from "@botops/src/lib/host-capacity";
import type { CapacityAxis, HostCapacity } from "@botops/src/types/emulator";
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";

// Recharts paints with SVG, which cannot read a Tailwind class — these have to be resolved values
const BINDING_FILL = "var(--color-danger)";
const SLACK_FILL = "var(--color-muted)";

export function CapacityChart({ capacity }: { capacity: HostCapacity }) {
  // An unmeasured axis has no bar: a missing reading is not a reading of zero, and drawing it as an
  // empty bar would make it look like the tightest constraint on the host.
  const plotted = capacity.readings
    .filter(
      (reading): reading is typeof reading & { headroom: number } =>
        reading.headroom !== null,
    )
    .map((reading) => ({
      axis: reading.axis,
      headroom: reading.headroom,
      label: CAPACITY_AXIS_LABEL[reading.axis],
    }));

  if (plotted.length === 0) {
    return (
      <p className="px-pane py-3 text-[11px] text-muted">
        Nothing on this host could be measured, so its headroom is unknown —
        which is not the same as room.
      </p>
    );
  }

  return (
    <div className="h-[132px] w-full">
      <ResponsiveContainer height="100%" width="100%">
        <BarChart
          barSize={14}
          data={plotted}
          layout="vertical"
          margin={{ bottom: 4, left: 4, right: 32, top: 4 }}
        >
          <XAxis hide type="number" />
          <YAxis
            axisLine={false}
            dataKey="label"
            tick={{ fill: "var(--color-muted)", fontSize: 10.5 }}
            tickLine={false}
            type="category"
            width={78}
          />
          <Bar dataKey="headroom" isAnimationActive={false} radius={2}>
            {plotted.map((entry) => (
              <Cell
                fill={
                  entry.axis === capacity.bindingAxis
                    ? BINDING_FILL
                    : SLACK_FILL
                }
                key={entry.axis}
              />
            ))}
            <LabelList
              dataKey="headroom"
              fill="var(--color-foreground)"
              fontSize={10.5}
              position="right"
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export const isBinding = (axis: CapacityAxis, capacity: HostCapacity) =>
  capacity.bindingAxis === axis;
