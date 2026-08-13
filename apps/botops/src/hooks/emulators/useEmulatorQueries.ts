import type { Bot } from "@bloxswaps/database";
import {
  EMULATOR_JOB_POLL_INTERVAL_MS,
  HOST_METRICS_HISTORY_LENGTH,
  HOST_METRICS_POLL_INTERVAL_MS,
} from "@botops/src/constants/emulators";
import { emulators } from "@botops/src/lib/api/emulators";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type {
  BotWiring,
  DeleteRequest,
  HostSample,
  ProvisionJob,
  ProvisionJobHandle,
  ProvisionRequest,
  RenameRequest,
} from "@botops/src/types/emulator";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { fleetKeys } from "../fleet/useFleetQuery";

const emulatorKeys = {
  all: ["emulators"] as const,
  inventory: (ip: Bot["ip"]) => [...emulatorKeys.all, "inventory", ip] as const,
  metrics: (ip: Bot["ip"]) => [...emulatorKeys.all, "metrics", ip] as const,
  job: (ip: Bot["ip"], jobId: ProvisionJob["jobId"]) =>
    [...emulatorKeys.all, "job", ip, jobId] as const,
};

// One SSH round trip per read, so it is read on demand and when a job lands — never on a timer
export const useEmulatorInventory = (ip: Bot["ip"]) =>
  useQuery({
    queryKey: emulatorKeys.inventory(ip),
    queryFn: () => emulators.inventory(ip),
  });

// Same round trip, but this one goes stale on its own: CPU and VRAM move without anyone acting
export const useHostMetrics = (ip: Bot["ip"]) =>
  useQuery({
    queryKey: emulatorKeys.metrics(ip),
    queryFn: () => emulators.metrics(ip),
    refetchInterval: HOST_METRICS_POLL_INTERVAL_MS,
  });

const share = (used: number, total: number) =>
  total > 0 ? (used / total) * 100 : 0;

/**
 * The live reading plus a rolling window of the ones before it. Nothing stores a host's past, so the
 * window is accumulated here: it starts empty and fills as samples land. Kept per host rather than
 * reset on switch, so going back to a host still shows the window it had built up.
 */
export const useHostMetricsHistory = (ip: Bot["ip"]) => {
  const query = useHostMetrics(ip);
  const [byHost, setByHost] = useState<Record<Bot["ip"], HostSample[]>>({});
  const metrics = query.data;

  // Keyed on readAt so a re-render, or a refetch that returned the same reading, appends nothing
  const readAt = metrics?.readAt;
  useEffect(() => {
    if (!metrics || readAt === undefined) return;
    setByHost((previous) => {
      const window = previous[ip] ?? [];
      if (window.at(-1)?.readAt === readAt) return previous;
      const sample: HostSample = {
        readAt,
        cpu: metrics.cpuPercent,
        memory: share(
          metrics.memoryTotalMb - metrics.memoryFreeMb,
          metrics.memoryTotalMb,
        ),
        vram: metrics.gpu
          ? share(metrics.gpu.vramUsedMb, metrics.gpu.vramTotalMb)
          : null,
      };
      return {
        ...previous,
        [ip]: [...window, sample].slice(-HOST_METRICS_HISTORY_LENGTH),
      };
    });
  }, [metrics, readAt, ip]);

  return { ...query, history: byHost[ip] ?? [] };
};

export const useProvisionJob = (
  ip: Bot["ip"],
  jobId: ProvisionJob["jobId"],
) => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: emulatorKeys.job(ip, jobId),
    queryFn: () => emulators.job(ip, jobId),
    // Polls while the job runs and while nothing has been read yet; a finished job never changes.
    // Deliberately outside the feed's pause: this follows work on a host, not a fleet reading.
    refetchInterval: ({ state }) =>
      state.data && state.data.state !== "running"
        ? false
        : EMULATOR_JOB_POLL_INTERVAL_MS,
  });

  const settled = Boolean(query.data && query.data.state !== "running");

  // A job that stopped running has changed the host, so the last inventory read is now stale
  useEffect(() => {
    if (!settled) return;
    queryClient.invalidateQueries({ queryKey: emulatorKeys.inventory(ip) });
  }, [settled, ip, queryClient]);

  return query;
};

const useJobMutation = <TArgs>(
  run: (args: TArgs) => Promise<ProvisionJobHandle>,
  title: string,
) => {
  const pushToast = useOverlaysStore((state) => state.pushToast);

  return useMutation({
    mutationFn: run,
    onSuccess: ({ jobId }) =>
      pushToast({
        tone: "success",
        title,
        body: `Job ${jobId} is running on the host. It reports every step as it goes.`,
      }),
    onError: (error) =>
      pushToast({
        tone: "danger",
        title: "Nothing was started",
        body: error.message,
      }),
  });
};

export const useProvisionEmulators = () =>
  useJobMutation<ProvisionRequest>(emulators.provision, "Provisioning started");

export const useRenameEmulator = () =>
  useJobMutation<RenameRequest>(emulators.rename, "Rename started");

export const useDeleteEmulator = () =>
  useJobMutation<DeleteRequest>(emulators.remove, "Delete started");

export const useWireBot = () => {
  const queryClient = useQueryClient();
  const pushToast = useOverlaysStore((state) => state.pushToast);

  return useMutation({
    mutationFn: ({
      botId,
      ip,
      adbPort,
    }: Pick<BotWiring, "botId" | "ip" | "adbPort">) =>
      emulators.wire(botId, ip, adbPort),
    onSuccess: ({ probe }) => {
      queryClient.invalidateQueries({ queryKey: fleetKeys.all });
      pushToast(
        probe.reachable
          ? {
              tone: "success",
              title: "Wiring saved",
              body: "adb answered on the new address.",
            }
          : {
              // The write is deliberate even when the probe fails — a host can still be coming up
              tone: "warning",
              title: "Wiring saved, adb did not answer",
              body: probe.detail,
            },
      );
    },
    onError: (error) =>
      pushToast({
        tone: "danger",
        title: "Nothing changed",
        body: error.message,
      }),
  });
};

export const useUnwireBot = () => {
  const queryClient = useQueryClient();
  const pushToast = useOverlaysStore((state) => state.pushToast);

  return useMutation({
    mutationFn: (botId: Bot["id"]) => emulators.unwire(botId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fleetKeys.all });
      pushToast({
        tone: "success",
        title: "Bot unwired",
        body: "It points at no emulator now, so the reconnect loop leaves it alone until you wire it again.",
      });
    },
    onError: (error) =>
      pushToast({
        tone: "danger",
        title: "Nothing changed",
        body: error.message,
      }),
  });
};
