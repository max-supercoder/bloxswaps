import type { Bot } from "@bloxswaps/database";
import {
  EMULATOR_JOB_POLL_INTERVAL_MS,
  HOST_METRICS_POLL_INTERVAL_MS,
} from "@botops/src/constants/emulators";
import { emulators } from "@botops/src/lib/api/emulators";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type {
  BotWiring,
  ProvisionJob,
  ProvisionJobHandle,
  ProvisionRequest,
  RenameRequest,
} from "@botops/src/types/emulator";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { fleetKeys } from "../fleet/useFleetQuery";

export const emulatorKeys = {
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
