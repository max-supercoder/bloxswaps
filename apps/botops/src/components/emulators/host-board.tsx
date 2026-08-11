"use client";

import { HostStats } from "@botops/src/components/emulators/host-stats";
import { HostSummary } from "@botops/src/components/emulators/host-summary";
import { InstanceTable } from "@botops/src/components/emulators/instance-table";
import { JobPanel } from "@botops/src/components/emulators/job-panel";
import { ProvisionDialog } from "@botops/src/components/emulators/provision-dialog";
import { RenameDialog } from "@botops/src/components/emulators/rename-dialog";
import { WiringDialog } from "@botops/src/components/emulators/wiring-dialog";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import {
  useDeleteEmulator,
  useEmulatorInventory,
  useHostMetricsHistory,
} from "@botops/src/hooks/emulators/useEmulatorQueries";
import { ApiError } from "@botops/src/lib/api/instance";
import { wiredBot } from "@botops/src/lib/emulator-wiring";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type { BotState } from "@botops/src/types/bot-state";
import type {
  EmulatorInstance,
  ProvisionJob,
} from "@botops/src/types/emulator";
import type { HostState } from "@botops/src/types/host-state";
import { Button } from "@heroui/react";
import {
  ArrowClockwiseIcon,
  CircleNotchIcon,
  CubeIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

const TOOLBAR_BUTTON_CLASS = "h-7 px-2.5 text-[11.5px]";

// The route's own sentence when it sent one — the client wrapper's prefix names the host twice
const readFailure = (error: Error) =>
  error instanceof ApiError && error.detail ? error.detail : error.message;

interface HostBoardProps {
  host: HostState;
  // The whole roster: rewiring is how a bot is moved onto this host from another one
  bots: BotState[];
  // Held by the screen: a job runs for minutes, and switching hosts must not lose it
  jobId: ProvisionJob["jobId"] | null;
  onJob: (jobId: ProvisionJob["jobId"] | null) => void;
}

export function HostBoard({ host, bots, jobId, onJob }: HostBoardProps) {
  const { data, error, isFetching, refetch } = useEmulatorInventory(host.ip);
  // Its own read: the host moves on its own, so neither read may hide the other's result
  const { data: metrics, history } = useHostMetricsHistory(host.ip);
  const [provisioning, setProvisioning] = useState(false);
  const [renaming, setRenaming] = useState<EmulatorInstance | null>(null);
  const [wiring, setWiring] = useState<EmulatorInstance | null>(null);
  const openConfirm = useOverlaysStore((state) => state.openConfirm);
  const remove = useDeleteEmulator();

  const onHost = bots.filter((bot) => bot.ip === host.ip);

  // The bot service is what actually refuses a delete — it holds the roster. This says what the
  // operator is about to lose, and makes them type the instance's name back before it will fire.
  const confirmDelete = (instance: EmulatorInstance) => {
    const bot = wiredBot(instance, onHost);

    openConfirm({
      title: `Delete instance ${instance.index}?`,
      sub: `MuMu wipes ${instance.name} off ${host.label}. Nothing brings it back — a replacement is a fresh clone of the Template.`,
      cta: "Delete emulator",
      confirmText: instance.name,
      impacts: [
        {
          text: "The instance's disk goes with it — its Roblox session, its cookie and everything installed on it",
          severity: "danger",
        },
        bot
          ? {
              text: `${bot.name} is wired to this emulator, so the bot service will refuse this until it is rewired`,
              severity: "danger",
            }
          : { text: "No bot on the roster points at it", severity: "ok" },
        instance.running
          ? {
              text: "It is running, so the host shuts it down before deleting it",
              severity: "warn",
            }
          : { text: "It is already shut down", severity: "ok" },
        {
          text: `adb port ${instance.stablePort} is freed, and the next emulator created here takes index ${instance.index}`,
          severity: "warn",
        },
      ],
      onRun: () =>
        remove.mutate(
          { index: instance.index, ip: host.ip, name: instance.name },
          { onSuccess: ({ jobId }) => onJob(jobId) },
        ),
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          className={TOOLBAR_BUTTON_CLASS}
          isDisabled={isFetching}
          onPress={() => refetch()}
          size="sm"
          variant="secondary"
        >
          {isFetching ? (
            <CircleNotchIcon className="animate-bo-spin" size={13} />
          ) : (
            <ArrowClockwiseIcon size={13} />
          )}
          {isFetching ? "Reading the host…" : "Re-read the host"}
        </Button>

        <Button
          className={TOOLBAR_BUTTON_CLASS}
          isDisabled={!data}
          onPress={() => setProvisioning(true)}
          size="sm"
          variant="primary"
        >
          <CubeIcon size={13} />
          Create emulators
        </Button>

        <span className="ms-auto text-[11px] text-muted">
          Every read is an SSH call — only the host graph polls; the instance
          list is read on demand
        </span>
      </div>

      {jobId && (
        <JobPanel ip={host.ip} jobId={jobId} onClose={() => onJob(null)} />
      )}

      {error && !data && (
        <EmptyState
          message={`We could not read the emulators on ${host.label}, and nothing was changed. ${readFailure(error)}`}
        />
      )}

      {!(data || error) && (
        <EmptyState
          message={`Reading the MuMu instances on ${host.label} over SSH`}
        />
      )}

      {data && <HostSummary host={host} inventory={data} />}

      {metrics && <HostStats history={history} metrics={metrics} />}

      {data &&
        (data.instances.length === 0 ? (
          <EmptyState
            message={`MuMu on ${host.label} reports no instance at all — not even a Template.`}
          />
        ) : (
          <InstanceTable
            bots={onHost}
            inventory={data}
            onDelete={confirmDelete}
            onRename={setRenaming}
            onWire={setWiring}
          />
        ))}

      {provisioning && data && (
        <ProvisionDialog
          host={host}
          inventory={data}
          onClose={() => setProvisioning(false)}
          onStarted={onJob}
        />
      )}

      {renaming && (
        <RenameDialog
          bots={bots}
          host={host}
          instance={renaming}
          onClose={() => setRenaming(null)}
          onStarted={onJob}
        />
      )}

      {wiring && (
        <WiringDialog
          bots={bots}
          host={host}
          instance={wiring}
          onClose={() => setWiring(null)}
          onStarted={onJob}
        />
      )}
    </div>
  );
}
