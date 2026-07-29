"use client";

import type {
  BotBudgets,
  BotCookieState,
  BotLists,
  BotWsState,
} from "@bloxswaps/common";
import {
  ACCOUNT_LIST_LIMIT,
  EMULATOR_RESTART_TIMEOUT_MS,
  LIST_CLEANUP_THRESHOLD,
  LOBBY_COUNT_TTL_SECONDS,
  MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST,
  MAX_TRADE_TIMEOUT,
  ROBLOX_BLOCK_RATE_LIMIT,
  ROBLOX_UNBLOCK_RATE_LIMIT,
  ROBLOX_UNFRIEND_RATE_LIMIT,
  WS_HEARTBEAT_INTERVAL,
  WS_MAX_MISSED_PONGS,
} from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import { FIX_ICONS } from "@botops/src/components/fix-icons";
import type { AvailabilityCell } from "@botops/src/components/ui/availability-strip";
import { AvailabilityStrip } from "@botops/src/components/ui/availability-strip";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { Meter } from "@botops/src/components/ui/meter";
import { Panel } from "@botops/src/components/ui/panel";
import { StatusGlyph } from "@botops/src/components/ui/status-marker";
import { EVENT_SEVERITY_TEXT_CLASS } from "@botops/src/constants/events";
import { ROUTES } from "@botops/src/constants/nav";
import { BOT_TIMELINE_SIZE } from "@botops/src/constants/read-model";
import {
  STATUS_LABELS,
  STATUS_SEVERITY,
  STATUS_TEXT_CLASS,
} from "@botops/src/constants/status";
import { useRunCommand } from "@botops/src/hooks/commands/useCommandMutations";
import { useBot, useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import type { AccessGate } from "@botops/src/lib/access";
import { adminGate, canRun, isAdmin } from "@botops/src/lib/access";
import { ApiError } from "@botops/src/lib/api/instance";
import {
  cookieSeverity,
  deriveBotStatus,
  heartbeatSeverity,
  lobbyCountSeverity,
  tradeElapsedSeverity,
} from "@botops/src/lib/bot-status";
import type { DiagnosisFixKind } from "@botops/src/lib/diagnosis";
import { diagnose } from "@botops/src/lib/diagnosis";
import {
  formatAge,
  formatDuration,
  formatHostPort,
  formatTimeLeft,
  pluralize,
  secondsSince,
  secondsUntil,
} from "@botops/src/lib/format";
import type { Impact } from "@botops/src/lib/impact";
import { describeImpact } from "@botops/src/lib/impact";
import { useFeedStore } from "@botops/src/stores/feed";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type { BotDetailPayload } from "@botops/src/types/api-payload";
import type { BotState } from "@botops/src/types/bot-state";
import type { BotStatus } from "@botops/src/types/bot-status";
import type { OperatorRole } from "@botops/src/types/connection";
import type { FleetEvent } from "@botops/src/types/fleet-event";
import type { HostState } from "@botops/src/types/host-state";
import type { Severity } from "@botops/src/types/severity";
import { Button, cn, Tooltip } from "@heroui/react";
import type { Icon } from "@phosphor-icons/react";
import {
  ArrowLeftIcon,
  ArrowsClockwiseIcon,
  BroomIcon,
  CookieIcon,
  DesktopTowerIcon,
  FileTextIcon,
  FirstAidKitIcon,
  FunnelIcon,
  GameControllerIcon,
  KeyIcon,
  MonitorArrowUpIcon,
  PlugsConnectedIcon,
  ProhibitInsetIcon,
  SwapIcon,
  UserMinusIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import { notFound, useRouter } from "next/navigation";

const HEADER_BUTTON_CLASS = "h-7 px-2.5 text-[11.5px]";
const PANEL_BUTTON_CLASS = "h-[30px] px-[11px] text-[12px]";

// Fewer than this many unfriend calls left in the minute is a warning — the handoff's threshold
// table, which reads it off ROBLOX_UNFRIEND_RATE_LIMIT rather than storing it in the bot service.
const UNFRIEND_WARNING_LEFT = 3;

// Hours in the availability strip, one cell each
const AVAILABILITY_HOURS = 12;
const HOUR_SECONDS = 3600;

// The host cards' wording for a reading nothing produces. One phrase across the console, so an
// operator learns it once — never a 0, a dash or an empty bar standing in for a measurement.
const NOT_REPORTED = "Not reported";

// The panel's whole job is a confident call. Idle, drift and live all turn on the game session, so
// with that missing there is nothing to be confident about. Each of these three lines is only shown
// against the reading it is about being absent, so it says the bot is silent — not that the platform
// can never know — and stops being shown the moment that bot reports.
const UNDIAGNOSABLE_HEADLINE = "We cannot diagnose this bot";
const UNDIAGNOSABLE_EXPLANATION =
  "Its socket is open — that much we can see. It is not reporting the game session, lobby or emulator readings a diagnosis is written from, so any headline here would be a guess. The recovery paths below still run; read what each one touches before you use it.";

const BUDGETS_UNREPORTED =
  "This bot is not reporting its block, unblock and unfriend budgets, so we cannot show you what is left in this minute.";
const LISTS_UNREPORTED =
  "This bot is not reporting the size of its friends list or its blocklist.";

// The diagnosis panel wears the bot's status colour — a 34% border over a 7% tint. Tailwind never
// sees an interpolated class name, so every pair is spelled out.
const DIAGNOSIS_SKIN: Record<BotStatus, string> = {
  live: "border-[color:color-mix(in_oklab,var(--success)_34%,var(--border))] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--success)_7%,var(--overlay)),var(--overlay))]",
  drift:
    "border-[color:color-mix(in_oklab,var(--warning)_34%,var(--border))] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--warning)_7%,var(--overlay)),var(--overlay))]",
  idle: "border-[color:color-mix(in_oklab,var(--color-info)_34%,var(--border))] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--color-info)_7%,var(--overlay)),var(--overlay))]",
  captcha:
    "border-[color:color-mix(in_oklab,var(--warning)_34%,var(--border))] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--warning)_7%,var(--overlay)),var(--overlay))]",
  auth: "border-[color:color-mix(in_oklab,var(--danger)_34%,var(--border))] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--danger)_7%,var(--overlay)),var(--overlay))]",
  down: "border-[color:color-mix(in_oklab,var(--danger)_34%,var(--border))] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--danger)_7%,var(--overlay)),var(--overlay))]",
  drain:
    "border-[color:color-mix(in_oklab,var(--muted)_34%,var(--border))] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--muted)_7%,var(--overlay)),var(--overlay))]",
  unknown:
    "border-[color:color-mix(in_oklab,var(--muted)_34%,var(--border))] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--muted)_7%,var(--overlay)),var(--overlay))]",
};

// A healthy signal reads plain — only trouble earns a colour. "muted" is a state we measured and
// know is quiet (a bot holding no leg); "unknown" is a state nobody measured. They share an ink but
// never a wording: the value beside them reads "Idle" for one and "Not reported" for the other.
type SignalTone = Severity | "muted";

const SIGNAL_VALUE_CLASS: Record<SignalTone, string> = {
  ok: "text-foreground",
  warn: "text-warning",
  danger: "text-danger",
  unknown: "text-muted",
  muted: "text-muted",
};

// The toggle says what the click does next, not what the bot is doing now
const drainTitle = (gate: AccessGate | null, draining: BotState["drain"]) => {
  if (gate) return gate.title;
  if (draining) return "Put this bot back in rotation";
  return "Finish the current leg and take no new ones";
};

// The label doubles as the readout, so an unknown state names itself instead of borrowing "Drain"
const drainLabel = (draining: BotState["drain"]) => {
  if (draining === null) return NOT_REPORTED;
  return draining ? "Draining" : "Drain";
};

interface Signal {
  label: string;
  icon: Icon;
  status: BotStatus;
  value: string;
  tone: SignalTone;
  note: string;
}

// The socket tile tracks the heartbeat rather than the derived bot status: a socket can be open and
// still be two pings late, which is the thing the tile exists to show. bots:live settles open vs
// closed on its own, so a missing pong time downgrades the reading without denying the socket.
const socketStatus = (ws: BotWsState, severity: Severity): BotStatus => {
  if (!ws.open) return "down";
  if (severity === "unknown") return "unknown";
  if (severity === "ok") return "live";
  return "drift";
};

const socketValue = (open: BotWsState["open"], beatSeconds: number | null) => {
  if (!open) return "Closed";
  if (beatSeconds === null) return NOT_REPORTED;
  return `${beatSeconds}s ago`;
};

const wsNote = (missedPongs: BotWsState["missedPongs"]) =>
  missedPongs === null
    ? `no pong count on record · pinged every ${WS_HEARTBEAT_INTERVAL / 1000}s`
    : `${missedPongs}/${WS_MAX_MISSED_PONGS} missed pongs · pinged every ${WS_HEARTBEAT_INTERVAL / 1000}s`;

const sessionStatus = (session: BotState["session"]): BotStatus => {
  if (session === null) return "unknown";
  if (!session.inGame) return "idle";
  if (!session.inOwnServer) return "drift";
  return "live";
};

const sessionValue = (session: BotState["session"]) => {
  if (session === null) return NOT_REPORTED;
  if (!session.inGame) return "No session";
  if (!session.inOwnServer) return "Wrong lobby";
  return "In its VIP server";
};

// A challenge is what holds the session at the menu, so the note quotes how long it has been up
const sessionNote = (
  bot: BotState,
  captchaSince: BotDetailPayload["captchaSince"],
  now: number,
) => {
  if (bot.captcha && captchaSince !== null) {
    return `captcha gate first seen ${formatAge(secondsSince(captchaSince, now))}`;
  }
  if (bot.session === null) {
    return "the presence check alerts on its result, then discards it";
  }
  if (bot.session.inGame) return `place ${bot.placeId ?? "id not on record"}`;
  return "app at the menu, or crash-looped after launch";
};

// An absent lobby key is the lobby being gone, and the bot counts itself, so a live lobby can never
// read 0 — rendering one would invent an empty room rather than admit to an unread key.
const lobbyStatus = (severity: Severity): BotStatus => {
  if (severity === "unknown") return "unknown";
  return severity === "ok" ? "live" : "drift";
};

const lobbyNote = (ageSeconds: number | null, severity: Severity) => {
  if (ageSeconds === null) {
    return `no count on record — the ${LOBBY_COUNT_TTL_SECONDS}s lobby key is gone`;
  }
  if (severity === "warn") {
    return `count stale — the ${LOBBY_COUNT_TTL_SECONDS}s TTL expired`;
  }
  return `reconciled ${ageSeconds}s ago`;
};

const cookieStatus = (cookie: BotCookieState): BotStatus => {
  if (cookie.state === null) return "unknown";
  if (cookie.state === "rejected") return "auth";
  if (cookie.state === "expiring") return "captcha";
  return "live";
};

// A null state makes the two timestamps unknown too, so "no expiry on record" is only sayable below
const cookieValue = (cookie: BotCookieState, now: number) => {
  if (cookie.state === null) return NOT_REPORTED;
  if (cookie.state === "rejected") return "Rejected (401)";
  if (cookie.expiresAt === null) return "Valid, no expiry on record";
  return cookie.state === "expiring"
    ? formatTimeLeft(secondsUntil(cookie.expiresAt, now))
    : "Valid";
};

// The row count is a real reading even when the health triple beside it is not
const cookieNote = (cookie: BotCookieState) => {
  const rotation = `${pluralize(cookie.inRotation, "cookie")} in rotation`;
  if (cookie.state === null)
    return `${rotation} · nothing records cookie health`;
  return rotation;
};

const emulatorStatus = (emulator: BotState["emulator"]): BotStatus => {
  if (emulator === null) return "unknown";
  return emulator.adbOk ? "live" : "down";
};

const emulatorValue = (emulator: BotState["emulator"], now: number) => {
  if (emulator === null) return NOT_REPORTED;
  if (emulator.bootedAt === null) return "Not booted";
  return `${formatDuration(secondsSince(emulator.bootedAt, now))} up`;
};

// The address comes off the bot row, so it is worth quoting even when nothing has probed it
const emulatorNote = (bot: BotState) => {
  const address = formatHostPort(bot.ip, bot.adbPort);
  if (bot.emulator === null) return `nothing probes adb — ${address} on record`;
  return bot.emulator.adbOk
    ? `adb reachable at ${address}`
    : "adb unreachable — check adb-remote on the host";
};

// A bot holding no leg is parked, not healthy — the bar glyph says so without claiming success.
// bot_trade answers that outright, so "Idle" here is a measurement, unlike a missing start time.
const tradeStatus = (
  trade: BotState["trade"],
  severity: Severity,
): BotStatus => {
  if (trade === null) return "drain";
  if (severity === "unknown") return "unknown";
  if (severity === "ok") return "live";
  return "captcha";
};

const tradeValue = (
  trade: BotState["trade"],
  elapsedSeconds: number | null,
) => {
  if (trade === null) return "Idle";
  if (elapsedSeconds === null) return NOT_REPORTED;
  return `${elapsedSeconds}s`;
};

const tradeNote = (trade: BotState["trade"], elapsedSeconds: number | null) => {
  if (trade === null) return "no leg in progress";
  const cap =
    elapsedSeconds === null
      ? "no start time on record"
      : `${MAX_TRADE_TIMEOUT}s cap`;
  return `${trade.robloxUsername} · botTrade #${trade.botTradeId} · ${cap}`;
};

const blockSeverity = (left: BotBudgets["block"]): Severity => {
  if (left === 0) return "danger";
  if (left === 1) return "warn";
  return "ok";
};

const listSeverity = (size: BotLists["blocklist"]): Severity =>
  size > LIST_CLEANUP_THRESHOLD ? "warn" : "ok";

const buildSignals = (
  bot: BotState,
  captchaSince: BotDetailPayload["captchaSince"],
  now: number,
): Signal[] => {
  const beat =
    bot.ws.lastPongAt === null ? null : secondsSince(bot.ws.lastPongAt, now);
  const beatSeverity = heartbeatSeverity(beat);
  const lobbyAge =
    bot.lobby === null ? null : secondsSince(bot.lobby.reconciledAt, now);
  const lobbySeverity = lobbyCountSeverity(lobbyAge);
  const elapsed =
    bot.trade === null || bot.trade.startedAt === null
      ? null
      : secondsSince(bot.trade.startedAt, now);
  const tradeSeverity = tradeElapsedSeverity(elapsed);

  return [
    {
      label: "Socket",
      icon: PlugsConnectedIcon,
      status: socketStatus(bot.ws, beatSeverity),
      value: socketValue(bot.ws.open, beat),
      tone: bot.ws.open ? beatSeverity : "danger",
      note: wsNote(bot.ws.missedPongs),
    },
    {
      label: "Game session",
      icon: GameControllerIcon,
      status: sessionStatus(bot.session),
      value: sessionValue(bot.session),
      tone: STATUS_SEVERITY[sessionStatus(bot.session)],
      note: sessionNote(bot, captchaSince, now),
    },
    {
      label: "Lobby",
      icon: UsersThreeIcon,
      status: lobbyStatus(lobbySeverity),
      value:
        bot.lobby === null
          ? NOT_REPORTED
          : pluralize(bot.lobby.count, "player"),
      tone: lobbySeverity,
      note: lobbyNote(lobbyAge, lobbySeverity),
    },
    {
      label: "Cookie",
      icon: CookieIcon,
      status: cookieStatus(bot.cookie),
      value: cookieValue(bot.cookie, now),
      tone: cookieSeverity(bot.cookie.state),
      note: cookieNote(bot.cookie),
    },
    {
      label: "Emulator",
      icon: DesktopTowerIcon,
      status: emulatorStatus(bot.emulator),
      value: emulatorValue(bot.emulator, now),
      tone: STATUS_SEVERITY[emulatorStatus(bot.emulator)],
      note: emulatorNote(bot),
    },
    {
      label: "Trade",
      icon: SwapIcon,
      status: tradeStatus(bot.trade, tradeSeverity),
      value: tradeValue(bot.trade, elapsed),
      tone: bot.trade === null ? "muted" : tradeSeverity,
      note: tradeNote(bot.trade, elapsed),
    },
  ];
};

const hourSeverity = (inHour: FleetEvent[]): Severity => {
  if (inHour.some((event) => event.severity === "error")) return "danger";
  if (inHour.some((event) => event.severity === "warn")) return "warn";
  return "ok";
};

// The read model keeps no availability history, so the strip is built from the same events the
// timeline shows: one cell per hour, worst severity in the hour wins.
const buildAvailability = (
  timeline: FleetEvent[],
  now: number,
): AvailabilityCell[] =>
  Array.from({ length: AVAILABILITY_HOURS }, (_, index) => {
    const hoursAgo = AVAILABILITY_HOURS - index;
    const inHour = timeline.filter(
      (event) =>
        Math.floor(secondsSince(event.occurredAt, now) / HOUR_SECONDS) ===
        hoursAgo - 1,
    );

    return {
      id: `${hoursAgo}h`,
      severity: hourSeverity(inHour),
      title: `${hoursAgo}h ago`,
    };
  });

// A cell here is titled "9h ago" and keeps its severity in the colour alone, so the strip is read out
// as the hours that were not clean rather than as 12 unlabelled buckets.
const availabilitySummary = (cells: AvailabilityCell[]) => {
  const flagged = cells.filter((cell) => cell.severity !== "ok");
  if (flagged.length === 0) return `All ${AVAILABILITY_HOURS} hours healthy`;

  const hours = flagged
    .map(
      (cell) =>
        `${cell.severity === "danger" ? "errors" : "warnings"} ${cell.title}`,
    )
    .join(", ");

  return `${AVAILABILITY_HOURS - flagged.length} of ${AVAILABILITY_HOURS} hours healthy · ${hours}`;
};

function GatedButton({
  label,
  icon,
  gate,
  variant,
  className,
  onRun,
}: {
  label: string;
  icon?: Icon;
  gate: AccessGate | null;
  variant: "primary" | "secondary";
  className?: string;
  onRun: () => void;
}) {
  const pushToast = useOverlaysStore((state) => state.pushToast);
  const ButtonIcon = icon;

  const button = (
    <Button
      aria-disabled={gate !== null}
      className={cn(PANEL_BUTTON_CLASS, className, gate && "opacity-50")}
      onPress={() => {
        if (gate) {
          pushToast({ tone: "warning", title: gate.title, body: gate.body });
          return;
        }
        onRun();
      }}
      size="sm"
      variant={variant}
    >
      {ButtonIcon && <ButtonIcon size={14} />}
      {label}
    </Button>
  );

  if (!gate) return button;

  return (
    <Tooltip delay={0}>
      {button}
      <Tooltip.Content>{gate.title}</Tooltip.Content>
    </Tooltip>
  );
}

function BotHeader({
  bot,
  host,
  status,
  role,
}: {
  bot: BotState;
  host: HostState;
  status: BotStatus;
  role: OperatorRole;
}) {
  const router = useRouter();
  const runCommand = useRunCommand();
  const openRdp = useOverlaysStore((state) => state.openRdp);
  const pushToast = useOverlaysStore((state) => state.pushToast);

  // With no drain state on record the toggle cannot say which way it would flip, so it is gated
  // rather than rendered unpressed — an untinted chip reads as "in rotation", which we do not know.
  const drainGate: AccessGate | null =
    bot.drain === null
      ? {
          title: "Drain state not reported",
          body: "Nothing records whether this bot is draining, so we cannot tell you what this toggle would change.",
        }
      : adminGate(canRun(role, "setDrain"), "Draining a bot");

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <Button
        className={HEADER_BUTTON_CLASS}
        onPress={() => router.push(ROUTES.fleet)}
        size="sm"
        variant="secondary"
      >
        <ArrowLeftIcon size={13} />
        Fleet
      </Button>

      <StatusGlyph status={status} />
      <h2 className="font-bold text-[17px] tracking-[-0.015em]">{bot.name}</h2>
      <span
        aria-hidden
        className={cn(
          "rounded-[5px] bg-surface px-[7px] py-[3px] font-bold text-[10px] uppercase tracking-[0.05em]",
          STATUS_TEXT_CLASS[status],
        )}
        data-stlabel
      >
        {STATUS_LABELS[status]}
      </span>

      <span className="font-mono text-[11px] text-muted">
        {bot.botId} · {bot.host} {formatHostPort(bot.ip, bot.adbPort)} · place{" "}
        {bot.placeId ?? "unknown"} · code {bot.linkCode ?? "not set"}
      </span>

      <div className="ml-auto flex gap-1.5">
        <button
          aria-disabled={drainGate !== null}
          // No state to advertise means no toggle: the control drops to a plain gated button
          aria-pressed={bot.drain ?? undefined}
          className={cn(
            "flex h-7 items-center gap-1.5 rounded-[7px] border border-border bg-surface px-2.5 text-[11.5px] text-foreground transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]",
            bot.drain &&
              "border-[color:color-mix(in_oklab,var(--warning)_50%,var(--border))] bg-[color:color-mix(in_oklab,var(--warning)_16%,var(--surface))]",
            drainGate && "opacity-50",
          )}
          data-btn
          onClick={() => {
            if (drainGate) {
              pushToast({
                tone: "warning",
                title: drainGate.title,
                body: drainGate.body,
              });
              return;
            }
            runCommand.mutate({
              name: "setDrain",
              botId: bot.botId,
              drain: !bot.drain,
            });
          }}
          title={drainTitle(drainGate, bot.drain)}
          type="button"
        >
          <FunnelIcon size={14} />
          {drainLabel(bot.drain)}
        </button>

        <GatedButton
          className={HEADER_BUTTON_CLASS}
          gate={adminGate(isAdmin(role), "Opening a host session")}
          icon={MonitorArrowUpIcon}
          label="Open host"
          onRun={() => openRdp(host, bot)}
          variant="secondary"
        />
        <Button
          className={HEADER_BUTTON_CLASS}
          onPress={() => router.push(ROUTES.liveServer(bot.botId))}
          size="sm"
          variant="primary"
        >
          <UsersThreeIcon size={14} />
          Live server
        </Button>
      </div>
    </div>
  );
}

function DiagnosisPanel({
  bot,
  host,
  fleet,
  status,
  now,
  role,
}: {
  bot: BotState;
  host: HostState;
  fleet: BotState[];
  status: BotStatus;
  now: number;
  role: OperatorRole;
}) {
  const runCommand = useRunCommand();
  const openConfirm = useOverlaysStore((state) => state.openConfirm);
  const openRdp = useOverlaysStore((state) => state.openRdp);

  // "unknown" is the one status whose inputs were never measured, so there is nothing to diagnose
  // from and no fix to recommend. Every other branch of diagnose() reads a reading we actually have.
  const diagnosis =
    status === "unknown" ? null : diagnose(bot, host, fleet, now);
  const impacts = describeImpact(bot, host, now);

  const handlers: Record<
    DiagnosisFixKind,
    { gate: AccessGate | null; run: () => void }
  > = {
    rdp: {
      gate: adminGate(isAdmin(role), "Opening a host session"),
      run: () => openRdp(host, bot),
    },
    restart: {
      gate: adminGate(canRun(role, "restartBot"), "Restart bot"),
      run: () =>
        openConfirm({
          title: `Restart ${bot.name}?`,
          sub: "Force-stop Roblox, re-push lua, inject cookie, rejoin the lobby.",
          cta: "Restart bot",
          impacts,
          onRun: () =>
            runCommand.mutate({ name: "restartBot", botId: bot.botId }),
        }),
    },
    vipRestart: {
      gate: adminGate(canRun(role, "resetVipServer"), "Reset VIP + restart"),
      run: () =>
        openConfirm({
          title: `Reset ${bot.name}'s VIP server and restart?`,
          sub: "Rotates the join code, kicks everyone inside, then relaunches so the bot rejoins on the new code.",
          cta: "Reset VIP + restart",
          impacts,
          // Chained rather than fired together: the relaunch is only worth running once the new
          // join code has been persisted.
          onRun: () =>
            runCommand.mutate(
              { name: "resetVipServer", botId: bot.botId },
              {
                onSuccess: () =>
                  runCommand.mutate({ name: "restartBot", botId: bot.botId }),
              },
            ),
        }),
    },
    emulator: {
      gate: adminGate(canRun(role, "restartEmulator"), "Power-cycle emulator"),
      run: () =>
        openConfirm({
          title: `Power-cycle ${bot.name}'s emulator?`,
          sub: `Reboots the guest and waits up to ${EMULATOR_RESTART_TIMEOUT_MS / 1000}s for adb to come back. Only ${MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST} power-cycle runs per host at a time.`,
          cta: "Power-cycle emulator",
          impacts,
          onRun: () =>
            runCommand.mutate({ name: "restartEmulator", botId: bot.botId }),
        }),
    },
    drain: {
      gate: adminGate(canRun(role, "setDrain"), "Taking a bot out of drain"),
      run: () =>
        runCommand.mutate({
          name: "setDrain",
          botId: bot.botId,
          drain: false,
        }),
    },
  };

  // The three recovery paths below stay whatever happens — an undiagnosable bot is still one an
  // operator has to act on. Only the primary recommendation drops out, because it was the guess.
  const recommended = diagnosis && (
    <GatedButton
      gate={handlers[diagnosis.fix.kind].gate}
      icon={FIX_ICONS[diagnosis.fix.icon]}
      label={diagnosis.fix.label}
      onRun={handlers[diagnosis.fix.kind].run}
      variant="primary"
    />
  );

  return (
    <section className={cn("rounded-lg border p-pane", DIAGNOSIS_SKIN[status])}>
      <div className="flex items-center gap-2">
        <FirstAidKitIcon
          aria-hidden
          className={STATUS_TEXT_CLASS[status]}
          size={16}
        />
        <h2 className="font-bold text-[13px]">
          {diagnosis ? diagnosis.headline : UNDIAGNOSABLE_HEADLINE}
        </h2>
      </div>
      <p className="mt-2 max-w-[78ch] text-[12.5px] text-muted leading-[1.6]">
        {diagnosis ? diagnosis.explanation : UNDIAGNOSABLE_EXPLANATION}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {recommended}
        <GatedButton
          gate={handlers.restart.gate}
          label="Restart bot"
          onRun={handlers.restart.run}
          variant="secondary"
        />
        <GatedButton
          gate={handlers.vipRestart.gate}
          label="Reset VIP + restart"
          onRun={handlers.vipRestart.run}
          variant="secondary"
        />
        <GatedButton
          className="border-[color:color-mix(in_oklab,var(--danger)_40%,var(--border))] text-danger"
          gate={handlers.emulator.gate}
          label="Power-cycle emulator"
          onRun={handlers.emulator.run}
          variant="secondary"
        />
      </div>
    </section>
  );
}

function SignalCard({ signal }: { signal: Signal }) {
  const SignalIcon = signal.icon;

  return (
    <Panel padded>
      <div className="flex items-center gap-[7px]">
        <SignalIcon aria-hidden className="text-muted" size={14} />
        <span className="font-semibold text-[9.5px] text-muted uppercase tracking-[0.08em]">
          {signal.label}
        </span>
        {/* The value below names the state in words, so this glyph is a redundant severity cue and
            carries no screen-reader copy of its own — unlike StatusMarker. */}
        <span aria-hidden className="ml-auto" data-st={signal.status} />
      </div>
      <div
        className={cn(
          "mt-[7px] font-bold text-[16px] tabular-nums",
          SIGNAL_VALUE_CLASS[signal.tone],
        )}
      >
        {signal.value}
      </div>
      <p className="mt-1 text-[11px] text-muted leading-[1.45]">
        {signal.note}
      </p>
    </Panel>
  );
}

// A meter with no numerator is not drawn at all: a bar at 0% reads as an exhausted budget or an
// empty list, which is the opposite of "nobody measured it". Same wording as the host cards.
function Unreported({ reason }: { reason: string }) {
  return (
    <div>
      <div className="font-semibold text-[11px] text-muted">{NOT_REPORTED}</div>
      <p className="mt-[5px] text-[10.5px] text-muted">{reason}</p>
    </div>
  );
}

function BudgetMeters({ budgets }: { budgets: BotBudgets }) {
  return (
    <>
      <Meter
        label="block-user"
        maxValue={ROBLOX_BLOCK_RATE_LIMIT}
        severity={blockSeverity(budgets.block)}
        value={budgets.block}
        valueLabel={`${budgets.block} of ${ROBLOX_BLOCK_RATE_LIMIT} left`}
      />
      <Meter
        label="unblock-user"
        maxValue={ROBLOX_UNBLOCK_RATE_LIMIT}
        severity="ok"
        value={budgets.unblock}
        valueLabel={`${budgets.unblock} of ${ROBLOX_UNBLOCK_RATE_LIMIT} left`}
      />
      {/* Nothing counts unfriend calls, so an empty bar here would read as a spent budget rather
          than an untaken measurement — the limit is still worth naming, the remainder is not. */}
      <Meter
        label="unfriend"
        maxValue={ROBLOX_UNFRIEND_RATE_LIMIT}
        severity={
          budgets.unfriend === null
            ? "unknown"
            : budgets.unfriend < UNFRIEND_WARNING_LEFT
              ? "warn"
              : "ok"
        }
        value={budgets.unfriend ?? 0}
        valueLabel={
          budgets.unfriend === null
            ? `${ROBLOX_UNFRIEND_RATE_LIMIT} a minute — how many are left is not reported`
            : `${budgets.unfriend} of ${ROBLOX_UNFRIEND_RATE_LIMIT} left`
        }
      />
    </>
  );
}

function ListMeters({ lists }: { lists: BotLists }) {
  return (
    <>
      <Meter
        label="Blocklist"
        maxValue={ACCOUNT_LIST_LIMIT}
        note={
          lists.blocklist > LIST_CLEANUP_THRESHOLD
            ? `Past the ${LIST_CLEANUP_THRESHOLD} threshold — scheduled cleanup now sweeps unconditionally.`
            : `Under the ${LIST_CLEANUP_THRESHOLD} cleanup threshold.`
        }
        severity={listSeverity(lists.blocklist)}
        value={lists.blocklist}
        valueLabel={`${lists.blocklist} / ${ACCOUNT_LIST_LIMIT}`}
        valueTone="severity"
      />
      <Meter
        label="Friends"
        maxValue={ACCOUNT_LIST_LIMIT}
        note={
          lists.friends > LIST_CLEANUP_THRESHOLD
            ? "Escalated sweep — a paced friend pass takes about 20 minutes per bot."
            : "Healthy headroom."
        }
        severity={listSeverity(lists.friends)}
        value={lists.friends}
        valueLabel={`${lists.friends} / ${ACCOUNT_LIST_LIMIT}`}
        valueTone="severity"
      />
    </>
  );
}

function BudgetPanel({ bot }: { bot: BotState }) {
  return (
    <Panel meta="per account, per 60s" title="Roblox rate-limit budget">
      <div className="p-pane">
        <div className="flex flex-col gap-2.5">
          {bot.budgets === null ? (
            <Unreported reason={BUDGETS_UNREPORTED} />
          ) : (
            <BudgetMeters budgets={bot.budgets} />
          )}
        </div>

        <div className="my-3 h-px bg-separator" />

        <div className="flex flex-col gap-2.5">
          {bot.lists === null ? (
            <Unreported reason={LISTS_UNREPORTED} />
          ) : (
            <ListMeters lists={bot.lists} />
          )}
        </div>
      </div>
    </Panel>
  );
}

function TimelinePanel({
  timeline,
  now,
}: {
  timeline: FleetEvent[];
  now: number;
}) {
  return (
    <Panel
      className="flex flex-col"
      meta={`last ${BOT_TIMELINE_SIZE} events on this bot`}
      title="Timeline"
    >
      {timeline.length === 0 ? (
        <p className="px-pane py-[18px] text-[11.5px] text-muted">
          Nothing has happened on this bot in the events we hold.
        </p>
      ) : (
        <div className="max-h-[298px] flex-1 overflow-y-auto">
          {timeline.map((event) => (
            <div
              className="grid grid-cols-[46px_132px_1fr] items-baseline gap-[9px] border-[color:color-mix(in_oklab,var(--separator)_40%,transparent)] border-b px-pane py-[7px] text-[11.5px]"
              key={event.id}
            >
              <span className="font-mono text-[10.5px] text-muted tabular-nums">
                {formatAge(secondsSince(event.occurredAt, now))}
              </span>
              <span
                className={cn(
                  "font-mono text-[10.5px]",
                  EVENT_SEVERITY_TEXT_CLASS[event.severity],
                )}
              >
                {event.type}
              </span>
              <span>{event.message}</span>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

function ActionsPanel({
  bot,
  host,
  now,
  role,
}: {
  bot: BotState;
  host: HostState;
  now: number;
  role: OperatorRole;
}) {
  const runCommand = useRunCommand();
  const openConfirm = useOverlaysStore((state) => state.openConfirm);

  // Both sweeps run over whatever is on the account, so an unread list size changes the sentence
  // rather than the action — never a count we did not take.
  const blocklistImpact: Impact =
    bot.lists === null
      ? {
          text: `Every account on the list is unblocked, paced at ${ROBLOX_UNBLOCK_RATE_LIMIT} per 60s — nothing reports how many that is`,
          severity: "unknown",
        }
      : {
          text: `${pluralize(bot.lists.blocklist, "account")} to unblock, paced at ${ROBLOX_UNBLOCK_RATE_LIMIT} per 60s`,
          severity: "ok",
        };

  const cleanupImpact: Impact =
    bot.lists === null
      ? {
          text: `Both lists sweep back under ${LIST_CLEANUP_THRESHOLD} entries — neither size is reported`,
          severity: "unknown",
        }
      : {
          text: `Friends ${bot.lists.friends} and blocklist ${bot.lists.blocklist} sweep back under ${LIST_CLEANUP_THRESHOLD} entries`,
          severity: "ok",
        };

  const actions: {
    label: string;
    icon: Icon;
    gate: AccessGate | null;
    run: () => void;
  }[] = [
    {
      label: "Clear lobby",
      icon: BroomIcon,
      gate: adminGate(canRun(role, "clearLobby"), "Clear lobby"),
      run: () =>
        openConfirm({
          title: `Clear ${bot.name}'s lobby?`,
          sub: "Blocks every idle player immediately; anyone mid-trade or with a fresh inventory request is skipped.",
          cta: "Clear lobby",
          impacts: describeImpact(bot, host, now),
          onRun: () =>
            runCommand.mutate({ name: "clearLobby", botId: bot.botId }),
        }),
    },
    {
      label: "Clear blocklist",
      icon: ProhibitInsetIcon,
      gate: adminGate(canRun(role, "clearBlocklist"), "Clear blocklist"),
      run: () =>
        openConfirm({
          title: `Clear ${bot.name}'s blocklist?`,
          sub: "Unblocks every account on the list, paced to stay inside the Roblox rate limit.",
          cta: "Clear blocklist",
          impacts: [
            blocklistImpact,
            {
              text: "The gateway acks the moment the sweep starts, so the count settles over the next few minutes",
              severity: "warn",
            },
            {
              text: "No lobby is dropped and no trade is touched",
              severity: "ok",
            },
          ],
          onRun: () =>
            runCommand.mutate({ name: "clearBlocklist", botId: bot.botId }),
        }),
    },
    {
      label: "Cleanup (unfriend + unblock)",
      icon: UserMinusIcon,
      gate: adminGate(canRun(role, "cleanupBot"), "Cleanup"),
      run: () =>
        openConfirm({
          title: `Clean up ${bot.name}?`,
          sub: "Unconditional sweep of both lists, including banned users.",
          cta: "Clean up",
          impacts: [
            cleanupImpact,
            {
              text: "A paced friend pass takes about 20 minutes on this bot",
              severity: "warn",
            },
            { text: "Trades in flight are not touched", severity: "ok" },
          ],
          onRun: () =>
            runCommand.mutate({ name: "cleanupBot", botId: bot.botId }),
        }),
    },
    {
      label: "Sync inventory",
      icon: ArrowsClockwiseIcon,
      gate: adminGate(canRun(role, "syncBotInventory"), "Sync inventory"),
      run: () =>
        runCommand.mutate({ name: "syncBotInventory", botId: bot.botId }),
    },
    {
      label: "Reset VIP server",
      icon: KeyIcon,
      gate: adminGate(canRun(role, "resetVipServer"), "Reset VIP server"),
      run: () =>
        openConfirm({
          title: `Reset ${bot.name}'s VIP server?`,
          sub: "Rotates the join code and kicks everyone currently inside.",
          cta: "Reset VIP server",
          impacts: describeImpact(bot, host, now),
          onRun: () =>
            runCommand.mutate({ name: "resetVipServer", botId: bot.botId }),
        }),
    },
    {
      label: "Pull settlement journal",
      icon: FileTextIcon,
      // The bot writes the journal on the emulator, but the admin gateway has no command for
      // reading it back yet, so this stays visible and inert rather than pretending to work.
      gate: {
        title: "Not exposed yet",
        body: "The bot service has no settlement-journal command on its admin gateway, so this cannot run from here.",
      },
      run: () => {},
    },
  ];

  return (
    <Panel title="Everything else you can do to this bot">
      <div className="p-pane">
        <div className="flex flex-wrap gap-1.5">
          {actions.map((action) => (
            <GatedButton
              key={action.label}
              gate={action.gate}
              icon={action.icon}
              label={action.label}
              onRun={action.run}
              variant="secondary"
            />
          ))}
        </div>
        <p className="mt-2.5 text-[10.5px] text-muted">
          Every one of these maps to a Socket.IO event the bot service already
          exposes.
        </p>
      </div>
    </Panel>
  );
}

export function BotDetail({ botId }: { botId: Bot["id"] }) {
  const { data, error } = useBot(botId);
  const { data: fleet } = useFleet();
  const { data: operator } = useOperator();
  const now = useFeedStore((state) => state.lastGoodAt);

  // The read model has no record of this bot at all — that is a 404, not an empty panel
  if (error instanceof ApiError && error.status === 404) notFound();
  // A failed poll leaves the last good snapshot in the cache — keep showing it rather than blanking
  if (error && !data) {
    return (
      <EmptyState message="We could not read this bot's snapshot. The console keeps retrying in the background." />
    );
  }
  if (!data || !fleet) {
    return <EmptyState message="Reading this bot's snapshot" />;
  }

  const { bot, captchaSince, timeline } = data;
  const host = fleet.hosts.find((entry) => entry.ip === bot.ip);
  if (!host) {
    return (
      <EmptyState
        message={`Waiting for ${bot.host} to report in — a host snapshot expires after 60 seconds, and this bot's diagnosis is written against its host.`}
      />
    );
  }

  const role = operator?.role ?? "none";
  const status = deriveBotStatus(bot);
  const availability = buildAvailability(timeline, now);

  return (
    <div className="flex flex-col gap-3">
      <BotHeader bot={bot} host={host} role={role} status={status} />

      <DiagnosisPanel
        bot={bot}
        fleet={fleet.bots}
        host={host}
        now={now}
        role={role}
        status={status}
      />

      <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-grid">
        {buildSignals(bot, captchaSince, now).map((signal) => (
          <SignalCard key={signal.label} signal={signal} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <BudgetPanel bot={bot} />
        <TimelinePanel now={now} timeline={timeline} />
      </div>

      <Panel padded>
        <h2 className="mb-1 font-bold text-[12.5px]">
          Availability · last {AVAILABILITY_HOURS} hours
        </h2>
        <p className="mb-2.5 text-[11px] text-muted">
          One cell per hour, worst event in the hour. Built from the{" "}
          {BOT_TIMELINE_SIZE} events we hold for this bot, so an hour with
          nothing recorded reads as healthy.
        </p>
        <AvailabilityStrip
          cells={availability}
          label={availabilitySummary(availability)}
        />
      </Panel>

      <ActionsPanel bot={bot} host={host} now={now} role={role} />
    </div>
  );
}
