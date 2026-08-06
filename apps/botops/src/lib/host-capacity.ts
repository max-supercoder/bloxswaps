import {
  HOST_CPU_DANGER_PERCENT,
  HOST_MEMORY_CEILING_PERCENT,
  HOST_VRAM_CEILING_PERCENT,
} from "@botops/src/constants/hosts";
import type {
  CapacityAxis,
  CapacityReading,
  EmulatorInventory,
  HostCapacity,
  HostMetrics,
} from "@botops/src/types/emulator";

/**
 * How many more emulators a host can take before the axis hits its ceiling, priced from what the
 * emulators already running on it actually cost. A host with none running gives no unit cost, so the
 * axis reports null rather than a guess.
 */
const headroomFrom = (
  used: number,
  ceiling: number,
  runningEmulators: number,
) => {
  if (runningEmulators <= 0 || used <= 0) return null;
  return Math.max(0, Math.floor((ceiling - used) / (used / runningEmulators)));
};

const percent = (used: number, total: number) =>
  total > 0 ? Math.round((used / total) * 100) : null;

const cpuReading = ({
  cpuPercent,
  runningEmulators,
}: HostMetrics): CapacityReading => {
  if (cpuPercent === null)
    return {
      axis: "cpu",
      headroom: null,
      usedPercent: null,
      detail: "Windows returned no CPU sample",
    };

  const headroom = headroomFrom(
    cpuPercent,
    HOST_CPU_DANGER_PERCENT,
    runningEmulators,
  );
  return {
    axis: "cpu",
    headroom,
    usedPercent: Math.round(cpuPercent),
    detail: `${Math.round(cpuPercent)}% of a ${HOST_CPU_DANGER_PERCENT}% ceiling across ${runningEmulators} emulators`,
  };
};

const memoryReading = ({
  memoryTotalMb,
  memoryFreeMb,
  runningEmulators,
}: HostMetrics): CapacityReading => {
  const used = memoryTotalMb - memoryFreeMb;
  const ceiling = (memoryTotalMb * HOST_MEMORY_CEILING_PERCENT) / 100;
  return {
    axis: "memory",
    headroom: headroomFrom(used, ceiling, runningEmulators),
    usedPercent: percent(used, memoryTotalMb),
    detail: `${Math.round(used / 1024)} of ${Math.round(memoryTotalMb / 1024)} GB used`,
  };
};

const vramReading = ({
  gpu,
  runningEmulators,
}: HostMetrics): CapacityReading => {
  if (!gpu)
    return {
      axis: "vram",
      headroom: null,
      usedPercent: null,
      detail: "No nvidia-smi on this host",
    };

  const ceiling = (gpu.vramTotalMb * HOST_VRAM_CEILING_PERCENT) / 100;
  return {
    axis: "vram",
    headroom: headroomFrom(gpu.vramUsedMb, ceiling, runningEmulators),
    usedPercent: percent(gpu.vramUsedMb, gpu.vramTotalMb),
    detail: `${gpu.vramUsedMb} of ${gpu.vramTotalMb} MiB on the ${gpu.name}`,
  };
};

// MuMu will not run an instance past its index ceiling, so a full index range caps the host outright
const slotReading = (inventory: EmulatorInventory): CapacityReading => {
  const taken = inventory.instances.length;
  const total = inventory.maxIndex + 1;
  return {
    axis: "slots",
    headroom: Math.max(0, total - taken),
    usedPercent: percent(taken, total),
    detail: `${taken} of ${total} instance indexes used`,
  };
};

export const readHostCapacity = (
  metrics: HostMetrics,
  inventory: EmulatorInventory,
): HostCapacity => {
  const readings = [
    cpuReading(metrics),
    memoryReading(metrics),
    vramReading(metrics),
    slotReading(inventory),
  ];

  // Only a measured axis can bind. An unmeasured one is unknown, and unknown is not room.
  const measured = readings.filter(
    (reading): reading is CapacityReading & { headroom: number } =>
      reading.headroom !== null,
  );
  if (measured.length === 0)
    return { readings, bindingAxis: null, headroom: null };

  const binding = measured.reduce((tightest, reading) =>
    reading.headroom < tightest.headroom ? reading : tightest,
  );
  return {
    readings,
    bindingAxis: binding.axis,
    headroom: binding.headroom,
  };
};

export const CAPACITY_AXIS_LABEL: Record<CapacityAxis, string> = {
  cpu: "CPU",
  memory: "RAM",
  vram: "VRAM",
  slots: "Index slots",
};
