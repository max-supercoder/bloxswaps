"use client";

import { FingerprintLine } from "@botops/src/components/emulators/fingerprint";
import {
  DataTable,
  DataTableBody,
  DataTableHeader,
  DataTableRow,
} from "@botops/src/components/ui/data-table";
import { StatusMarker } from "@botops/src/components/ui/status-marker";
import { ROUTES } from "@botops/src/constants/nav";
import { NOT_REPORTED } from "@botops/src/constants/read-model";
import { deriveBotStatus } from "@botops/src/lib/bot-status";
import { wiredBots } from "@botops/src/lib/emulator-wiring";
import type { BotState } from "@botops/src/types/bot-state";
import type {
  EmulatorAdbMode,
  EmulatorInstance,
  EmulatorInventory,
} from "@botops/src/types/emulator";
import { cn } from "@heroui/react";
import {
  LinkSimpleIcon,
  PencilSimpleIcon,
  TrashSimpleIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import type { ReactNode } from "react";

// The Bot column carries two lines now (name, then the bot's live state), so it needs the room
const COLUMNS =
  "46px minmax(74px,0.7fr) minmax(168px,1.3fr) 74px 74px 76px 104px minmax(200px,1.7fr) 96px";

const EMULATOR_TABLE_MIN_WIDTH_PX = 1190;

// The bot service dials adb across the network, so only remote_connect can ever answer it
const ADB_MODE_LABELS: Record<EmulatorAdbMode, string> = {
  remote_connect: "remote",
  local_connect: "local",
  close_connect: "off",
  unknown: NOT_REPORTED,
};

const ADB_MODE_CLASS: Record<EmulatorAdbMode, string> = {
  remote_connect: "text-muted",
  local_connect: "text-warning",
  close_connect: "text-danger",
  unknown: "text-muted",
};

const ADB_MODE_NOTE: Record<EmulatorAdbMode, string> = {
  remote_connect: "adb is reachable from the bot host",
  local_connect:
    "adb only listens on the emulator host itself — the bot service cannot reach it",
  close_connect: "adb is switched off on this instance",
  unknown: "This instance's config carries no adb setting at all",
};

// Three states, not two: null is an index no account has claimed — a parked clone or the Template,
// which wears whatever MuMu randomised for it and has nothing yet to be wrong against
const fingerprintVerdict = (ok: EmulatorInstance["fingerprintOk"]) => {
  if (ok === null) return { label: "No account on it", tone: "text-muted" };
  return ok
    ? { label: "Wearing its account's device", tone: "text-success" }
    : { label: "Drifted from its account's device", tone: "text-danger" };
};

function FingerprintCell({ instance }: { instance: EmulatorInstance }) {
  const { label, tone } = fingerprintVerdict(instance.fingerprintOk);

  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span
        className={cn(
          "font-semibold text-[10px] uppercase tracking-[0.06em]",
          tone,
        )}
      >
        {label}
      </span>
      <FingerprintLine fingerprint={instance.fingerprint} />
    </span>
  );
}

// Same hand-rolled control as the fleet table's row actions — a HeroUI button breaks the row height
function RowAction({
  label,
  icon,
  danger,
  onRun,
}: {
  label: string;
  icon: ReactNode;
  danger?: boolean;
  onRun: () => void;
}) {
  return (
    <button
      aria-label={label}
      className={cn(
        "grid size-6 place-items-center rounded-[6px] border border-border bg-surface text-foreground transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]",
        danger && "border-danger/45 text-danger",
      )}
      data-btn
      onClick={onRun}
      title={label}
      type="button"
    >
      {icon}
    </button>
  );
}

function WiredCell({
  instance,
  bots,
}: {
  instance: EmulatorInstance;
  bots: BotState[];
}) {
  const [bot, ...alsoWired] = wiredBots(instance, bots);

  if (!bot) {
    return (
      <span className="truncate text-[11px] text-muted">Nothing wired</span>
    );
  }

  const onStablePort = bot.adbPort === instance.stablePort;
  const status = deriveBotStatus(bot);
  // A disabled bot is down because nobody is reconnecting it, which is not the same fault as a
  // bot that is enabled and still down — the row has to separate the two
  const lobby = bot.snapshot?.lobby;

  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="flex min-w-0 items-baseline gap-1.5">
        <Link
          className="truncate font-semibold hover:underline"
          href={ROUTES.bot(bot.botId)}
        >
          {bot.name}
        </Link>
        {!onStablePort && (
          <span
            className="flex-none text-[10px] text-warning"
            title="Wired to the port MuMu happens to be using this boot. The remap task bridges the stable port instead, so this breaks on the next restart."
          >
            live port
          </span>
        )}
        {alsoWired.length > 0 && (
          <span
            className="flex-none text-[10px] text-warning"
            title={`Also wired to this instance's adb block: ${alsoWired.map((other) => other.name).join(", ")}. Deleting the instance unwires every one of them.`}
          >
            +{alsoWired.length} more
          </span>
        )}
      </span>

      <span className="flex min-w-0 items-center gap-1.5 text-[10px]">
        <StatusMarker status={status} />
        {!bot.enabled && (
          <span
            className="flex-none text-muted"
            title="Disabled in the fleet, so the bot service is not reconnecting it — this is why it reads down"
          >
            · disabled
          </span>
        )}
        {bot.lobbyOwner && (
          <span className="flex-none text-muted" title="Hosts the VIP server">
            · lobby
          </span>
        )}
        {lobby && (
          <span
            className="flex-none text-muted tabular-nums"
            title="Players in this bot's lobby"
          >
            · {lobby.count}
          </span>
        )}
        {bot.snapshot?.trade && (
          <span
            className="flex-none text-accent"
            title="A trade leg is in progress"
          >
            · trading
          </span>
        )}
      </span>
    </span>
  );
}

interface InstanceTableProps {
  inventory: EmulatorInventory;
  // Only the bots on this host — a port number means nothing without its ip
  bots: BotState[];
  onRename: (instance: EmulatorInstance) => void;
  onWire: (instance: EmulatorInstance) => void;
  onDelete: (instance: EmulatorInstance) => void;
}

export function InstanceTable({
  inventory,
  bots,
  onRename,
  onWire,
  onDelete,
}: InstanceTableProps) {
  const instances = [...inventory.instances].sort(
    (left, right) => left.index - right.index,
  );

  return (
    <DataTable
      ariaLabel="Emulator instances"
      minWidthPx={EMULATOR_TABLE_MIN_WIDTH_PX}
      stripe
    >
      <DataTableHeader columns={COLUMNS}>
        <span>Idx</span>
        <span>Name</span>
        <span>Bot</span>
        <span>Stable</span>
        <span>Live</span>
        <span>State</span>
        <span>adb</span>
        <span>Fingerprint</span>
        <span className="justify-self-end">Actions</span>
      </DataTableHeader>

      <DataTableBody>
        {instances.map((instance) => (
          <DataTableRow columns={COLUMNS} key={instance.index}>
            <span className="font-mono text-[11px] text-muted tabular-nums">
              {instance.index}
            </span>

            <span className="truncate font-semibold">
              {instance.name}
              {instance.index === inventory.template.index && (
                <span className="ms-1.5 text-[10px] text-muted">template</span>
              )}
            </span>

            <WiredCell bots={bots} instance={instance} />

            <span className="font-mono text-[11px] text-muted tabular-nums">
              {instance.stablePort}
            </span>
            <span className="font-mono text-[11px] text-muted tabular-nums">
              {instance.livePort ?? "—"}
            </span>

            <span
              className={cn(
                "truncate text-[11px]",
                instance.running ? "text-success" : "text-muted",
              )}
            >
              {instance.running ? "Running" : "Stopped"}
            </span>

            <span
              className={cn(
                "truncate text-[11px]",
                ADB_MODE_CLASS[instance.adbMode],
              )}
              title={ADB_MODE_NOTE[instance.adbMode]}
            >
              {ADB_MODE_LABELS[instance.adbMode]}
            </span>

            <FingerprintCell instance={instance} />

            <div className="flex justify-self-end gap-1">
              <RowAction
                icon={<PencilSimpleIcon size={13} />}
                label={`Rename instance ${instance.index}`}
                onRun={() => onRename(instance)}
              />
              <RowAction
                icon={<LinkSimpleIcon size={13} />}
                label={`Wire a bot to instance ${instance.index}`}
                onRun={() => onWire(instance)}
              />
              {/* The Template is what every clone is cut from, and the host refuses to delete it */}
              {instance.index !== inventory.template.index && (
                <RowAction
                  danger
                  icon={<TrashSimpleIcon size={13} />}
                  label={`Delete instance ${instance.index}`}
                  onRun={() => onDelete(instance)}
                />
              )}
            </div>
          </DataTableRow>
        ))}
      </DataTableBody>
    </DataTable>
  );
}
