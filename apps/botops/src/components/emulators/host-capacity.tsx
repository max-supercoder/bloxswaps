import { CapacityChart } from "@botops/src/components/emulators/capacity-chart";
import { Panel } from "@botops/src/components/ui/panel";
import { pluralize } from "@botops/src/lib/format";
import {
  CAPACITY_AXIS_LABEL,
  readHostCapacity,
} from "@botops/src/lib/host-capacity";
import type {
  EmulatorInventory,
  HostMetrics,
} from "@botops/src/types/emulator";
import { cn } from "@heroui/react";
import { GaugeIcon } from "@phosphor-icons/react";

const headroomTone = (headroom: number | null) => {
  if (headroom === null) return "text-muted";
  if (headroom === 0) return "text-danger";
  if (headroom <= 2) return "text-warning";
  return "text-foreground";
};

export function HostCapacityPanel({
  inventory,
  metrics,
}: {
  inventory: EmulatorInventory;
  metrics: HostMetrics;
}) {
  const capacity = readHostCapacity(metrics, inventory);
  const binding = capacity.readings.find(
    (reading) => reading.axis === capacity.bindingAxis,
  );

  return (
    <Panel
      icon={<GaugeIcon className="flex-none text-muted" size={16} />}
      meta={`${metrics.runningEmulators} running · read at ${new Date(metrics.readAt).toLocaleTimeString("en-GB")}`}
      title="Room for more bots"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-pane pt-pane">
        <span
          className={cn(
            "font-bold text-[22px] tabular-nums",
            headroomTone(capacity.headroom),
          )}
        >
          {capacity.headroom ?? "Unknown"}
        </span>
        <span className="text-[12px] text-muted">
          {capacity.headroom === null
            ? "nothing on this host could be measured"
            : `more ${pluralize(capacity.headroom, "emulator")} before ${
                binding ? CAPACITY_AXIS_LABEL[binding.axis] : "a limit"
              } runs out`}
        </span>
      </div>

      {binding && (
        <p className="px-pane pt-1 text-[11px] text-muted leading-[1.5]">
          {binding.detail}.
        </p>
      )}

      <div className="px-pane py-2">
        <CapacityChart capacity={capacity} />
      </div>

      <p className="border-separator border-t px-pane py-2 text-[10.5px] text-muted leading-[1.5]">
        Priced from what this host&rsquo;s own emulators cost, so the shortest
        bar is the answer. Each host binds on something different — reading one
        resource fleet-wide gives the wrong answer on most of them.
      </p>
    </Panel>
  );
}
