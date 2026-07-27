"use client";

import { EMULATOR_RESTART_TIMEOUT_MS } from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import { FIX_ICONS } from "@botops/src/components/fix-icons";
import { KpiBand } from "@botops/src/components/overview/kpi-band";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { Meter } from "@botops/src/components/ui/meter";
import { Panel } from "@botops/src/components/ui/panel";
import { StatusGlyph } from "@botops/src/components/ui/status-marker";
import {
  FLEET_ERROR_MESSAGE,
  FLEET_LOADING_MESSAGE,
} from "@botops/src/constants/empty-states";
import { EVENT_SEVERITY_TEXT_CLASS } from "@botops/src/constants/events";
import { NAV_ITEMS, ROUTES } from "@botops/src/constants/nav";
import {
  HOST_ROTATION_WARNING_PERCENT,
  MAX_TRIAGE_CARDS,
  RECENT_EVENTS_COUNT,
} from "@botops/src/constants/overview";
import { RDP_PORT } from "@botops/src/constants/rdp";
import { STATUS_LABELS, STATUS_TEXT_CLASS } from "@botops/src/constants/status";
import { useRunCommand } from "@botops/src/hooks/commands/useCommandMutations";
import { useEvents } from "@botops/src/hooks/events/useEventsQuery";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import {
  ADMIN_ONLY_TOOLTIP,
  adminOnlyToastBody,
  canRun,
} from "@botops/src/lib/access";
import {
  botsNeedingAttention,
  deriveBotStatus,
} from "@botops/src/lib/bot-status";
import { copyText } from "@botops/src/lib/clipboard";
import type { DiagnosisFixKind } from "@botops/src/lib/diagnosis";
import { diagnose } from "@botops/src/lib/diagnosis";
import {
  formatAge,
  formatDuration,
  secondsSince,
} from "@botops/src/lib/format";
import { describeImpact } from "@botops/src/lib/impact";
import { useFeedStore } from "@botops/src/stores/feed";
import type { ConfirmRequest } from "@botops/src/stores/overlays";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type { BotCommandName } from "@botops/src/types/bot-command";
import type { BotState } from "@botops/src/types/bot-state";
import type { BotStatus } from "@botops/src/types/bot-status";
import type { HostState } from "@botops/src/types/host-state";
import type { Severity } from "@botops/src/types/severity";
import { cn } from "@heroui/react";
import {
  CopyIcon,
  FirstAidKitIcon,
  HardDrivesIcon,
  MonitorArrowUpIcon,
  PulseIcon,
} from "@phosphor-icons/react";
import Link from "next/link";

// NAV_ITEMS is a fixed tuple, so the two screens this one links out to come off it by position
// rather than a second copy of their paths.
const [, FLEET_NAV, , EVENTS_NAV] = NAV_ITEMS;

const PANEL_BUTTON =
  "flex h-[25px] items-center rounded-[6px] border border-border bg-surface px-[9px] text-[11px] text-foreground transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]";
const CARD_BUTTON =
  "flex h-7 items-center gap-1.5 rounded-[7px] border border-border bg-surface px-2.5 text-[11.5px] text-foreground transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]";
const ROW_BUTTON =
  "flex h-6 items-center gap-1 rounded-[6px] border border-border bg-surface px-2 text-[10.5px] text-foreground transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]";
const PRIMARY_BUTTON =
  "flex h-7 items-center gap-1.5 rounded-[7px] bg-accent px-[11px] font-semibold text-[11.5px] text-accent-foreground shadow-[0_6px_24px_-8px_color-mix(in_oklab,var(--accent)_55%,transparent)] transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]";

// Every fix except "open the host" is a command the gateway already gates by role
const FIX_COMMAND = {
  restart: "restartBot",
  vipRestart: "resetVipServer",
  emulator: "restartEmulator",
  drain: "setDrain",
} as const satisfies Record<Exclude<DiagnosisFixKind, "rdp">, BotCommandName>;

const RESTART_SUB =
  "The bot force-stops Roblox, re-pushes the lua modules and rejoins its lobby.";

// A dark bot's last pong is how long it has been gone, not how fresh it is. With no pong timestamp
// at all there is no age either way — "0s ago" on a bot nobody has heard from is the worst reading
// this card could give.
const heartbeatLabel = (ws: BotState["ws"], now: number) => {
  if (ws.lastPongAt === null) return "heartbeat not reported";

  const age = secondsSince(ws.lastPongAt, now);
  return ws.open ? formatAge(age) : `${formatDuration(age)} dark`;
};

const confirmCopy = (
  kind: "restart" | "vipRestart" | "emulator",
  name: Bot["name"],
  host: HostState["label"],
): Pick<ConfirmRequest, "title" | "sub" | "cta"> => {
  if (kind === "emulator") {
    return {
      title: `Power-cycle the emulator behind ${name}?`,
      sub: `SSH to ${host} and cold-boot the guest — up to ${EMULATOR_RESTART_TIMEOUT_MS / 1000}s before adb is back.`,
      cta: "Power-cycle",
    };
  }

  if (kind === "vipRestart") {
    return {
      title: `Reset VIP server and restart ${name}?`,
      sub: RESTART_SUB,
      cta: "Reset & restart",
    };
  }

  return { title: `Restart ${name}?`, sub: RESTART_SUB, cta: "Restart bot" };
};

interface BotOnHostProps {
  bot: BotState;
  host: HostState;
}

function TriageCard({
  bot,
  host,
  fleet,
  now,
}: BotOnHostProps & { fleet: BotState[]; now: number }) {
  const { data: operator } = useOperator();
  const runCommand = useRunCommand();
  const openConfirm = useOverlaysStore((state) => state.openConfirm);
  const openRdp = useOverlaysStore((state) => state.openRdp);
  const pushToast = useOverlaysStore((state) => state.pushToast);

  const status = deriveBotStatus(bot);
  const { headline, explanation, fix } = diagnose(bot, host, fleet, now);
  const age = heartbeatLabel(bot.ws, now);

  // Opening the RDP dialog is not itself privileged — the dialog gates its own Connect button
  const gated =
    fix.kind !== "rdp" &&
    !canRun(operator?.role ?? "none", FIX_COMMAND[fix.kind]);
  const FixIcon = FIX_ICONS[fix.icon];

  const runFix = () => {
    if (gated) {
      pushToast({
        tone: "warning",
        title: ADMIN_ONLY_TOOLTIP,
        body: adminOnlyToastBody(fix.label),
      });
      return;
    }

    if (fix.kind === "rdp") {
      openRdp(host, bot);
      return;
    }

    // Coming out of drain takes nothing away — it only puts the bot back in rotation
    if (fix.kind === "drain") {
      runCommand.mutate({ name: "setDrain", botId: bot.botId, drain: false });
      return;
    }

    openConfirm({
      ...confirmCopy(fix.kind, bot.name, host.label),
      impacts: describeImpact(bot, host, now),
      onRun: () => {
        if (fix.kind === "emulator") {
          runCommand.mutate({ name: "restartEmulator", botId: bot.botId });
          return;
        }

        // Chained rather than fired together: the relaunch is only worth running once the new
        // join code has been persisted.
        if (fix.kind === "vipRestart") {
          runCommand.mutate(
            { name: "resetVipServer", botId: bot.botId },
            {
              onSuccess: () =>
                runCommand.mutate({ name: "restartBot", botId: bot.botId }),
            },
          );
          return;
        }

        runCommand.mutate({ name: "restartBot", botId: bot.botId });
      },
    });
  };

  return (
    <article className="flex flex-col gap-[9px] bg-overlay p-pane">
      <div className="flex items-center gap-2">
        <StatusGlyph status={status} />
        <Link
          className="min-w-0 truncate font-bold text-[12.5px] tracking-[-0.01em]"
          href={ROUTES.bot(bot.botId)}
        >
          {bot.name}
        </Link>
        <span
          aria-hidden
          className={cn(
            "flex-none rounded-[5px] bg-surface px-1.5 py-0.5 font-bold text-[10px] uppercase tracking-[0.05em]",
            STATUS_TEXT_CLASS[status],
          )}
          data-stlabel
        >
          {STATUS_LABELS[status]}
        </span>
        <span className="ml-auto whitespace-nowrap text-[10.5px] text-muted tabular-nums">
          {host.label} · {age}
        </span>
      </div>

      <div className="font-semibold text-[12px] leading-[1.35]">{headline}</div>
      <p className="text-[11.5px] text-muted leading-[1.5]">{explanation}</p>

      <div className="mt-0.5 flex gap-1.5">
        <button
          aria-disabled={gated}
          className={cn(PRIMARY_BUTTON, gated && "opacity-50")}
          data-btn
          onClick={runFix}
          title={gated ? ADMIN_ONLY_TOOLTIP : undefined}
          type="button"
        >
          <FixIcon size={14} />
          {fix.label}
        </button>

        <Link className={CARD_BUTTON} data-btn href={ROUTES.bot(bot.botId)}>
          Diagnose
        </Link>

        <button
          className={CARD_BUTTON}
          data-btn
          onClick={() => openRdp(host, bot)}
          title="Reach the emulator host"
          type="button"
        >
          <MonitorArrowUpIcon size={14} />
          Host
        </button>
      </div>
    </article>
  );
}

function TriagePanel({
  bots,
  hosts,
  now,
}: {
  bots: BotState[];
  hosts: HostState[];
  now: number;
}) {
  // The host join runs before the cut: a bot whose host hash has expired must not eat a card slot
  const worstFirst = botsNeedingAttention(bots)
    .flatMap<BotOnHostProps>((bot) => {
      const host = hosts.find((candidate) => candidate.ip === bot.ip);
      return host ? [{ bot, host }] : [];
    })
    .slice(0, MAX_TRIAGE_CARDS);

  // Nothing publishes a game session, so those bots derive as "unknown" and ATTENTION_STATUSES
  // leaves them out. An empty list is only an all-clear for the bots we can actually read.
  const blind = bots.filter((bot) => deriveBotStatus(bot) === "unknown").length;

  return (
    <Panel
      action={
        <Link className={PANEL_BUTTON} data-btn href={FLEET_NAV.href}>
          Open fleet
        </Link>
      }
      icon={<FirstAidKitIcon className="flex-none text-danger" size={16} />}
      meta={
        blind === 0
          ? "diagnosis and the one action that fixes it"
          : `${blind} of ${bots.length} bots report no game session`
      }
      title="Triage — worst first"
    >
      {worstFirst.length === 0 ? (
        <p className="p-pane text-[11.5px] text-muted">
          {blind === 0
            ? "Nothing needs a human right now."
            : "Nothing we can read needs a human right now."}
        </p>
      ) : (
        // 1px gaps over a separator-coloured background: a hairline grid rather than three boxes
        <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-px bg-separator">
          {worstFirst.map(({ bot, host }) => (
            <TriageCard
              bot={bot}
              fleet={bots}
              host={host}
              key={bot.botId}
              now={now}
            />
          ))}
        </div>
      )}
    </Panel>
  );
}

const rotationSeverity = (percent: number): Severity => {
  if (percent === 100) return "ok";
  if (percent > HOST_ROTATION_WARNING_PERCENT) return "warn";
  return "danger";
};

// Reuses the bot marker shapes, as the design does — a host with no adb is as dark as a dead bot.
// A reachable host with no bots in the snapshot has no rotation to fail, so it reads live, as /hosts
// reads the same host. A null adbOk is nobody having probed it, which is not "unreachable".
const hostMarker = (
  adbOk: HostState["adbOk"],
  percent: number | null,
): BotStatus => {
  if (adbOk === false) return "down";
  if (adbOk === null) return "unknown";
  if (percent === null || percent === 100) return "live";
  if (percent > HOST_ROTATION_WARNING_PERCENT) return "drift";
  return "down";
};

function HostRow({ host, bots }: { host: HostState; bots: BotState[] }) {
  const openRdp = useOverlaysStore((state) => state.openRdp);
  const pushToast = useOverlaysStore((state) => state.pushToast);

  // A bot with no session says nothing about rotation, so it is out of the denominator too —
  // counting it as out of rotation would read a whole host as dead off a measurement nobody took.
  const statuses = bots
    .filter((bot) => bot.ip === host.ip)
    .map((bot) => deriveBotStatus(bot));
  const readable = statuses.filter((status) => status !== "unknown");
  const inRotation = readable.filter(
    (status) => status === "live" || status === "drain",
  ).length;
  // null, never 0: with nothing readable on the host there is no rotation to read, and a 0% reads
  // as dead
  const percent = readable.length
    ? Math.round((inRotation / readable.length) * 100)
    : null;
  // Nothing publishes host:state:<ip> yet — host-grid.tsx calls an unreported metric absent for the
  // same reason: a 0% cpu on a live host is a number an operator would act on.
  const cpu =
    host.cpuPercent === null
      ? "cpu not reported"
      : `cpu ${Math.round(host.cpuPercent)}%`;
  const address = `${host.ip}:${RDP_PORT}`;

  const copyAddress = async () => {
    try {
      await copyText(address);
      pushToast({
        tone: "success",
        title: "Copied the host address",
        body: address,
      });
    } catch (error) {
      pushToast({
        tone: "warning",
        title: error instanceof Error ? error.message : "Nothing was copied",
        body: address,
        selectable: true,
      });
    }
  };

  return (
    <div className="grid min-h-row grid-cols-[96px_1fr_auto] items-center gap-2.5 border-[color-mix(in_oklab,var(--separator)_55%,transparent)] border-b py-[7px]">
      <div className="flex min-w-0 items-center gap-[7px]">
        {/* Not StatusGlyph: its screen-reader copy is the bot vocabulary. The counter to the right
            narrates rotation in words, so adb is the one thing the glyph says that no text does. */}
        <span aria-hidden data-st={hostMarker(host.adbOk, percent)} />
        {host.adbOk === false && (
          <span className="sr-only">This host lost adb</span>
        )}
        {host.adbOk === null && (
          <span className="sr-only">No adb reading for this host</span>
        )}
        <span className="truncate font-semibold text-[11.5px]">
          {host.label}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {percent === null ? (
          <span className="flex-1 text-[10.5px] text-muted">
            No bot on this host is reporting
          </span>
        ) : (
          <Meter
            className="flex-1"
            hideLabel
            label={`${host.label} bots in rotation`}
            maxValue={100}
            severity={rotationSeverity(percent)}
            value={percent}
          />
        )}
        <span className="min-w-24 whitespace-nowrap text-right text-[10.5px] text-muted tabular-nums">
          {percent === null ? cpu : `${inRotation}/${readable.length} · ${cpu}`}
        </span>
      </div>

      <div className="flex gap-1">
        <button
          className={ROW_BUTTON}
          data-btn
          onClick={() => openRdp(host)}
          title="Open an RDP session on this host now"
          type="button"
        >
          <MonitorArrowUpIcon size={12} />
          RDP
        </button>
        <button
          aria-label="Copy host address"
          className="grid size-6 place-items-center rounded-[6px] border border-border bg-surface text-muted transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]"
          data-btn
          onClick={copyAddress}
          title={`Copy ${address}`}
          type="button"
        >
          <CopyIcon size={12} />
        </button>
      </div>
    </div>
  );
}

function HostsPanel({ bots, hosts }: { bots: BotState[]; hosts: HostState[] }) {
  // adbOk is null when nothing has probed the host, which is not the same as unreachable —
  // "0 of 3 reachable" off no probe is a number an operator would page someone over
  const probed = hosts.filter((host) => host.adbOk !== null);
  const meta =
    probed.length === 0
      ? "adb reachability not reported"
      : `${probed.filter((host) => host.adbOk).length} of ${probed.length} reachable`;

  return (
    <Panel
      icon={<HardDrivesIcon className="flex-none text-muted" size={16} />}
      meta={meta}
      title="Hosts"
    >
      <div className="px-pane pt-1.5 pb-pane">
        {hosts.map((host) => (
          <HostRow bots={bots} host={host} key={host.ip} />
        ))}
      </div>
    </Panel>
  );
}

function StateChangesPanel({ now }: { now: number }) {
  const { data } = useEvents(null);
  const events = (data?.events ?? []).slice(0, RECENT_EVENTS_COUNT);

  return (
    <Panel
      action={
        <Link className={PANEL_BUTTON} data-btn href={EVENTS_NAV.href}>
          All events
        </Link>
      }
      icon={<PulseIcon className="flex-none text-muted" size={16} />}
      title="State changes"
    >
      {events.length === 0 ? (
        <p className="p-pane text-[11.5px] text-muted">
          Nothing has changed state yet.
        </p>
      ) : (
        <div className="max-h-[246px] overflow-y-auto">
          {events.map((event) => (
            <div
              className="grid min-h-row grid-cols-[52px_128px_1fr] items-center gap-[9px] border-[color-mix(in_oklab,var(--separator)_45%,transparent)] border-b px-pane py-[7px] text-row"
              key={event.id}
            >
              <span className="font-mono text-[10.5px] text-muted tabular-nums">
                {formatAge(secondsSince(event.occurredAt, now))}
              </span>
              <span
                className={cn(
                  "truncate font-mono text-[10.5px]",
                  EVENT_SEVERITY_TEXT_CLASS[event.severity],
                )}
              >
                {event.type}
              </span>
              <span className="truncate">{event.message}</span>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

export function OverviewScreen() {
  const { data, error } = useFleet();
  // The console clock, frozen the moment the feed stops being live
  const now = useFeedStore((state) => state.lastGoodAt);

  // A failed poll leaves the last good snapshot in the cache — keep showing it rather than blanking
  if (error && !data) return <EmptyState message={FLEET_ERROR_MESSAGE} />;
  if (!data) return <EmptyState message={FLEET_LOADING_MESSAGE} />;

  return (
    <div className="flex flex-col gap-[14px]">
      <KpiBand bots={data.bots} now={now} />
      <TriagePanel bots={data.bots} hosts={data.hosts} now={now} />
      <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-grid">
        <HostsPanel bots={data.bots} hosts={data.hosts} />
        <StateChangesPanel now={now} />
      </div>
    </div>
  );
}
