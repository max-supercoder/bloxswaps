import { Meter } from "@botops/src/components/ui/meter";
import { Panel } from "@botops/src/components/ui/panel";
import {
  HOST_CPU_DANGER_PERCENT,
  HOST_CPU_WARNING_PERCENT,
} from "@botops/src/constants/hosts";
import { pluralize } from "@botops/src/lib/format";
import type { HostMetrics } from "@botops/src/types/emulator";
import type { Severity } from "@botops/src/types/severity";
import { GaugeIcon } from "@phosphor-icons/react";

const percent = (used: number, total: number) =>
  total > 0 ? Math.round((used / total) * 100) : 0;

// The same thresholds for every resource: nothing here claims to know what a given host can take
const tone = (used: number, total: number): Severity => {
  const share = percent(used, total);
  if (share >= HOST_CPU_DANGER_PERCENT) return "danger";
  if (share >= HOST_CPU_WARNING_PERCENT) return "warn";
  return "ok";
};

const gb = (mb: number) => Math.round(mb / 1024);

export function HostStats({ metrics }: { metrics: HostMetrics }) {
  const memoryUsedMb = metrics.memoryTotalMb - metrics.memoryFreeMb;

  return (
    <Panel
      icon={<GaugeIcon className="flex-none text-muted" size={16} />}
      meta={`${pluralize(metrics.runningEmulators, "emulator")} running · read at ${new Date(metrics.readAt).toLocaleTimeString("en-GB")}`}
      title="Host"
    >
      <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-grid p-pane">
        {metrics.cpuPercent === null ? (
          <p className="text-[11px] text-muted">
            Windows reported no CPU sample
          </p>
        ) : (
          <Meter
            label="CPU"
            maxValue={100}
            severity={tone(metrics.cpuPercent, 100)}
            value={metrics.cpuPercent}
            valueLabel={`${Math.round(metrics.cpuPercent)}%`}
            valueTone="severity"
          />
        )}

        <Meter
          label="Memory"
          maxValue={metrics.memoryTotalMb}
          severity={tone(memoryUsedMb, metrics.memoryTotalMb)}
          value={memoryUsedMb}
          valueLabel={`${gb(memoryUsedMb)} / ${gb(metrics.memoryTotalMb)} GB`}
          valueTone="severity"
        />

        {metrics.gpu && (
          <Meter
            label="VRAM"
            maxValue={metrics.gpu.vramTotalMb}
            note={`${metrics.gpu.name} · ${metrics.gpu.utilisation}% utilisation`}
            severity={tone(metrics.gpu.vramUsedMb, metrics.gpu.vramTotalMb)}
            value={metrics.gpu.vramUsedMb}
            valueLabel={`${metrics.gpu.vramUsedMb} / ${metrics.gpu.vramTotalMb} MiB`}
            valueTone="severity"
          />
        )}

        {metrics.disks.map((disk) => (
          <Meter
            key={disk.drive}
            label={`Disk ${disk.drive}`}
            maxValue={disk.totalGb}
            severity={tone(disk.totalGb - disk.freeGb, disk.totalGb)}
            value={disk.totalGb - disk.freeGb}
            valueLabel={`${disk.freeGb} GB free of ${disk.totalGb}`}
            valueTone="severity"
          />
        ))}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 border-separator border-t px-pane py-2 text-[10.5px] text-muted">
        <span>{metrics.hostname}</span>
        <span>
          up since {new Date(metrics.bootedAt).toLocaleString("en-GB")}
        </span>
        {metrics.adbRemapRanAt && (
          <span>
            adb remap ran{" "}
            {new Date(metrics.adbRemapRanAt).toLocaleTimeString("en-GB")}
          </span>
        )}
      </div>
    </Panel>
  );
}
