import { ResourceGraph } from "@botops/src/components/emulators/resource-graph";
import { Meter } from "@botops/src/components/ui/meter";
import { Panel } from "@botops/src/components/ui/panel";
import {
  HOST_CPU_DANGER_PERCENT,
  HOST_CPU_WARNING_PERCENT,
} from "@botops/src/constants/hosts";
import { pluralize } from "@botops/src/lib/format";
import type { HostMetrics, HostSample } from "@botops/src/types/emulator";
import type { Severity } from "@botops/src/types/severity";
import { GaugeIcon } from "@phosphor-icons/react";

const percent = (used: number, total: number) =>
  total > 0 ? Math.round((used / total) * 100) : 0;

// One set of thresholds for every resource: nothing here claims to know what a given host can take
const tone = (share: number | null): Severity => {
  if (share === null) return "unknown";
  if (share >= HOST_CPU_DANGER_PERCENT) return "danger";
  if (share >= HOST_CPU_WARNING_PERCENT) return "warn";
  return "ok";
};

const gb = (mb: number) => Math.round(mb / 1024);

export function HostStats({
  metrics,
  history,
}: {
  metrics: HostMetrics;
  history: HostSample[];
}) {
  const memoryUsedMb = metrics.memoryTotalMb - metrics.memoryFreeMb;
  const memoryShare = percent(memoryUsedMb, metrics.memoryTotalMb);
  const vramShare = metrics.gpu
    ? percent(metrics.gpu.vramUsedMb, metrics.gpu.vramTotalMb)
    : null;

  return (
    <Panel
      icon={<GaugeIcon className="flex-none text-muted" size={16} />}
      meta={`${pluralize(metrics.runningEmulators, "emulator")} running · read at ${new Date(metrics.readAt).toLocaleTimeString("en-GB")}`}
      title="Host"
    >
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-grid p-pane">
        <ResourceGraph
          detail={`${metrics.runningEmulators} emulators`}
          field="cpu"
          history={history}
          label="CPU"
          severity={tone(metrics.cpuPercent)}
        />
        <ResourceGraph
          detail={`${gb(memoryUsedMb)} / ${gb(metrics.memoryTotalMb)} GB`}
          field="memory"
          history={history}
          label="Memory"
          severity={tone(memoryShare)}
        />
        {metrics.gpu && (
          <ResourceGraph
            detail={`${metrics.gpu.vramUsedMb} / ${metrics.gpu.vramTotalMb} MiB`}
            field="vram"
            history={history}
            label="VRAM"
            note={`${metrics.gpu.utilisation}% GPU`}
            severity={tone(vramShare)}
          />
        )}
      </div>

      {metrics.disks.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-grid border-separator border-t px-pane py-[11px]">
          {metrics.disks.map((disk) => (
            <Meter
              key={disk.drive}
              label={`Disk ${disk.drive}`}
              maxValue={disk.totalGb}
              severity={tone(percent(disk.totalGb - disk.freeGb, disk.totalGb))}
              value={disk.totalGb - disk.freeGb}
              valueLabel={`${disk.freeGb} GB free of ${disk.totalGb}`}
              valueTone="severity"
            />
          ))}
        </div>
      )}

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
        {history.length < 2 && <span>graph fills as readings arrive</span>}
      </div>
    </Panel>
  );
}
