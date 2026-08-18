"use client";

import type { BotLists, BotStateSnapshot, BotWsState } from "@bloxswaps/common";
import {
  ACCOUNT_LIST_LIMIT,
  EMULATOR_RESTART_TIMEOUT_MS,
  LIST_CLEANUP_THRESHOLD,
  LOBBY_COUNT_TTL_SECONDS,
  MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST,
  MAX_TRADE_TIMEOUT,
  MM2_PLACE_ID,
  ROBLOX_UNBLOCK_RATE_LIMIT,
  WS_HEARTBEAT_INTERVAL,
  WS_MAX_MISSED_PONGS,
} from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import { CookiesPanel } from "@botops/src/components/bot/cookies-panel";
import { InventoryPanel } from "@botops/src/components/bot/inventory-panel";
import { LobbyPanel } from "@botops/src/components/bot/lobby-panel";
import { TradePanel } from "@botops/src/components/bot/trade-panel";
import { BotPicker } from "@botops/src/components/emulators/bot-picker";
import { FIX_ICONS } from "@botops/src/components/fix-icons";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { Meter } from "@botops/src/components/ui/meter";
import { Panel } from "@botops/src/components/ui/panel";
import { MIN_COOKIE_ROTATION } from "@botops/src/constants/cookies";
import { UNWIRED_BOT_IP } from "@botops/src/constants/emulators";
import { ROUTES } from "@botops/src/constants/nav";
import { NOT_REPORTED } from "@botops/src/constants/read-model";
import {
  STATUS_LABELS,
  STATUS_RING_CLASS,
  STATUS_SEVERITY,
  STATUS_TEXT_CLASS,
} from "@botops/src/constants/status";
import { useSetBotEnabled } from "@botops/src/hooks/bots/useBotMutations";
import { useRunCommand } from "@botops/src/hooks/commands/useCommandMutations";
import { useUnwireBot } from "@botops/src/hooks/emulators/useEmulatorQueries";
import { useBot, useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import type { AccessGate } from "@botops/src/lib/access";
import {
  adminGate,
  canRun,
  commandGate,
  isAdmin,
} from "@botops/src/lib/access";
import { ApiError } from "@botops/src/lib/api/instance";
import {
  deriveBotStatus,
  heartbeatSeverity,
  lobbyCountSeverity,
  tradeElapsedSeverity,
} from "@botops/src/lib/bot-status";
import type { DiagnosisFixKind } from "@botops/src/lib/diagnosis";
import { diagnose } from "@botops/src/lib/diagnosis";
import {
  formatHostPort,
  pluralize,
  secondsSince,
} from "@botops/src/lib/format";
import type { Impact } from "@botops/src/lib/impact";
import { describeImpact } from "@botops/src/lib/impact";
import { useFeedStore } from "@botops/src/stores/feed";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type { BotState } from "@botops/src/types/bot-state";
import type { BotStatus } from "@botops/src/types/bot-status";
import type { OperatorRole } from "@botops/src/types/connection";
import type { HostState } from "@botops/src/types/host-state";
import type { Severity } from "@botops/src/types/severity";
import { Button, cn, Switch, Tabs, Tooltip } from "@heroui/react";
import type { Icon } from "@phosphor-icons/react";
import {
  ArrowLeftIcon,
  ArrowSquareOutIcon,
  ArrowsClockwiseIcon,
  BroomIcon,
  CookieIcon,
  EraserIcon,
  FileTextIcon,
  FirstAidKitIcon,
  GameControllerIcon,
  KeyIcon,
  LinkBreakIcon,
  MonitorArrowUpIcon,
  PlugsConnectedIcon,
  ProhibitInsetIcon,
  SwapIcon,
  UserMinusIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import { notFound, useRouter } from "next/navigation";

const HEADER_BUTTON_CLASS = "h-7 p-2.5 text-[11.5px]";
// HeroUI styles buttons by class, so an anchor wearing them gets the same hover and focus ring
const JOIN_LINK_CLASS =
  "button button--sm button--ghost h-7 gap-1.5 text-[11.5px]";
const PANEL_BUTTON_CLASS = "h-[30px] px-[11px] text-[12px]";

const LISTS_UNREPORTED =
  "This bot is not reporting the size of its friends list or its blocklist.";

// Spelled out because Tailwind never sees an interpolated class name
const DIAGNOSIS_SKIN: Record<BotStatus, string> = {
  live: "border-[color:color-mix(in_oklab,var(--success)_34%,var(--border))] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--success)_7%,var(--overlay)),var(--overlay))]",
  drift:
    "border-[color:color-mix(in_oklab,var(--warning)_34%,var(--border))] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--warning)_7%,var(--overlay)),var(--overlay))]",
  idle: "border-[color:color-mix(in_oklab,var(--color-info)_34%,var(--border))] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--color-info)_7%,var(--overlay)),var(--overlay))]",
  down: "border-[color:color-mix(in_oklab,var(--danger)_34%,var(--border))] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--danger)_7%,var(--overlay)),var(--overlay))]",
  unknown:
    "border-[color:color-mix(in_oklab,var(--muted)_34%,var(--border))] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--muted)_7%,var(--overlay)),var(--overlay))]",
};

// "muted" is a measured quiet (no leg), "unknown" is unmeasured — same ink, different wording
type SignalTone = Severity | "muted";

const SIGNAL_VALUE_CLASS: Record<SignalTone, string> = {
  ok: "text-foreground",
  warn: "text-warning",
  danger: "text-danger",
  unknown: "text-muted",
  muted: "text-muted",
};

interface Signal {
  label: string;
  icon: Icon;
  status: BotStatus;
  value: string;
  tone: SignalTone;
  note: string;
}

type Snapshot = BotStateSnapshot | null;
type Ws = BotWsState | null;
type Session = BotStateSnapshot["session"];

const UNREPORTED_NOTE = "nothing on record for this bot";

// Tracks the heartbeat, not the derived status — an open socket can still be two pings late
const socketStatus = (ws: Ws, severity: Severity): BotStatus => {
  if (ws === null) return "unknown";
  if (!ws.open) return "down";
  if (severity === "unknown") return "unknown";
  if (severity === "ok") return "live";
  return "drift";
};

const socketValue = (ws: Ws, beatSeconds: number | null) => {
  if (ws === null) return NOT_REPORTED;
  if (!ws.open) return "Closed";
  if (beatSeconds === null) return NOT_REPORTED;
  return `${beatSeconds}s ago`;
};

const socketTone = (ws: Ws, severity: Severity): SignalTone => {
  if (ws === null) return "unknown";
  return ws.open ? severity : "danger";
};

const wsNote = (ws: Ws) => {
  const ping = `pinged every ${WS_HEARTBEAT_INTERVAL / 1000}s`;
  if (ws === null || ws.missedPongs === null) {
    return `no pong count on record · ${ping}`;
  }
  return `${ws.missedPongs}/${WS_MAX_MISSED_PONGS} missed pongs · ${ping}`;
};

const sessionStatus = (session: Session): BotStatus => {
  if (session === null) return "unknown";
  if (!session.inGame) return "idle";
  // `null` is a lobby check that took no reading — only a measured `false` is a wrong lobby
  if (session.inOwnServer === null) return "unknown";
  if (session.inOwnServer === false) return "drift";
  return "live";
};

const sessionValue = (session: Session) => {
  if (session === null) return NOT_REPORTED;
  if (!session.inGame) return "No session";
  if (session.inOwnServer === null) return NOT_REPORTED;
  // The bot service restarts on this reading, so it is already being acted on when we render it
  if (session.inOwnServer === false) return "Not in its server";
  return "In its VIP server";
};

const sessionNote = (bot: BotState) => {
  const session = bot.snapshot?.session ?? null;
  if (session === null) {
    return "the presence check alerts on its result, then discards it";
  }
  if (!session.inGame) return "app at the menu, or crash-looped after launch";

  const place = `place ${bot.placeId ?? "id not on record"}`;
  // The job id is the one value that pastes straight into a server lookup
  return session.jobId ? `${place} · job ${session.jobId}` : place;
};

// The bot counts itself, so a live lobby can never read 0 — an absent key is a lobby gone
const lobbyStatus = (severity: Severity): BotStatus => {
  if (severity === "unknown") return "unknown";
  return severity === "ok" ? "live" : "drift";
};

const lobbyNote = (
  snapshot: Snapshot,
  ageSeconds: number | null,
  severity: Severity,
) => {
  if (!snapshot) return UNREPORTED_NOTE;
  if (ageSeconds === null)
    return "no lobby on record — the bot says it is gone";
  if (severity === "warn") {
    return `count stale — last reconciled over ${LOBBY_COUNT_TTL_SECONDS}s ago`;
  }
  return `reconciled ${ageSeconds}s ago`;
};

// A bot_cookie row count — nothing records whether Roblox still accepts any of them
const cookieStatus = (cookieCount: BotState["cookieCount"]): BotStatus => {
  if (cookieCount === 0) return "down";
  if (cookieCount < MIN_COOKIE_ROTATION) return "drift";
  return "live";
};

// A silent bot is not idle — calling it that is how an operator restarts a bot mid-trade
const tradeStatus = (snapshot: Snapshot, severity: Severity): BotStatus => {
  if (!snapshot) return "unknown";
  if (!snapshot.trade) return "idle";
  if (severity === "unknown") return "unknown";
  if (severity === "ok") return "live";
  return "drift";
};

const tradeValue = (snapshot: Snapshot, elapsedSeconds: number | null) => {
  if (!snapshot) return NOT_REPORTED;
  if (!snapshot.trade) return "Idle";
  if (elapsedSeconds === null) return NOT_REPORTED;
  return `${elapsedSeconds}s`;
};

const tradeTone = (snapshot: Snapshot, severity: Severity): SignalTone => {
  if (!snapshot) return "unknown";
  return snapshot.trade ? severity : "muted";
};

const tradeNote = (snapshot: Snapshot, elapsedSeconds: number | null) => {
  if (!snapshot) return UNREPORTED_NOTE;
  if (!snapshot.trade) return "no leg in progress";

  const { botTradeId, robloxUsername } = snapshot.trade;
  const cap =
    elapsedSeconds === null
      ? "no start time on record"
      : `${MAX_TRADE_TIMEOUT}s cap`;
  return `${robloxUsername} · botTrade #${botTradeId} · ${cap}`;
};

const listSeverity = (size: BotLists["blocklist"]): Severity =>
  size > LIST_CLEANUP_THRESHOLD ? "warn" : "ok";

const buildSignals = (bot: BotState, now: number): Signal[] => {
  const { snapshot } = bot;
  const ws = snapshot?.ws ?? null;
  const session = snapshot?.session ?? null;
  const lobby = snapshot?.lobby ?? null;

  const beat = ws?.lastPongAt == null ? null : secondsSince(ws.lastPongAt, now);
  const beatSeverity = heartbeatSeverity(beat);
  const lobbyAge =
    lobby === null ? null : secondsSince(lobby.reconciledAt, now);
  const lobbySeverity = lobbyCountSeverity(lobbyAge);
  const startedAt = snapshot?.trade?.startedAt ?? null;
  const elapsed = startedAt === null ? null : secondsSince(startedAt, now);
  const tradeSeverity = tradeElapsedSeverity(elapsed);

  return [
    {
      label: "Socket",
      icon: PlugsConnectedIcon,
      status: socketStatus(ws, beatSeverity),
      value: socketValue(ws, beat),
      tone: socketTone(ws, beatSeverity),
      note: wsNote(ws),
    },
    {
      label: "Game session",
      icon: GameControllerIcon,
      status: sessionStatus(session),
      value: sessionValue(session),
      tone: STATUS_SEVERITY[sessionStatus(session)],
      note: sessionNote(bot),
    },
    {
      label: "Lobby",
      icon: UsersThreeIcon,
      status: lobbyStatus(lobbySeverity),
      value: lobby === null ? NOT_REPORTED : pluralize(lobby.count, "player"),
      tone: lobbySeverity,
      note: lobbyNote(snapshot, lobbyAge, lobbySeverity),
    },
    {
      label: "Cookies",
      icon: CookieIcon,
      status: cookieStatus(bot.cookieCount),
      value: pluralize(bot.cookieCount, "cookie"),
      tone: STATUS_SEVERITY[cookieStatus(bot.cookieCount)],
      note: "on file in bot_cookie · nothing records whether Roblox still takes them",
    },
    {
      label: "Trade",
      icon: SwapIcon,
      status: tradeStatus(snapshot, tradeSeverity),
      value: tradeValue(snapshot, elapsed),
      tone: tradeTone(snapshot, tradeSeverity),
      note: tradeNote(snapshot, elapsed),
    },
  ];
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
  fleet,
  host,
  status,
  role,
}: {
  bot: BotState;
  fleet: BotState[];
  host: HostState;
  status: BotStatus;
  role: OperatorRole;
}) {
  const router = useRouter();
  const openRdp = useOverlaysStore((state) => state.openRdp);
  const openConfirm = useOverlaysStore((state) => state.openConfirm);
  const setEnabled = useSetBotEnabled(bot.botId);

  const confirmSetEnabled = () => {
    const enabled = !bot.enabled;
    openConfirm({
      title: enabled ? `Enable ${bot.name}?` : `Disable ${bot.name}?`,
      sub: enabled
        ? "The bot service starts reconnecting it on the next sweep."
        : "The bot service stops reconnecting it. A session already running is left alone.",
      impacts: [
        enabled
          ? {
              text: "It rejoins the rotation and can be handed trades again",
              severity: "warn",
            }
          : {
              text: "It takes no new trades once its current session ends",
              severity: "warn",
            },
        { text: "Reversible from here or the fleet table", severity: "ok" },
      ],
      cta: enabled ? "Enable" : "Disable",
      onRun: () => setEnabled.mutate(enabled),
    });
  };

  // Two routes in: the client deeplink, and the web page for when the OS handler does not fire
  const placeId = bot.placeId ?? MM2_PLACE_ID;
  const joinDeepLink = bot.linkCode
    ? `roblox://experiences/start?placeId=${placeId}&linkCode=${bot.linkCode}`
    : null;
  const joinWebUrl = bot.linkCode
    ? `https://www.roblox.com/games/${placeId}?privateServerLinkCode=${bot.linkCode}`
    : null;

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

      {/* Beside the way back, because it is the same move: the next bot is usually already named */}
      <div className="w-[200px]">
        <BotPicker
          botId={bot.botId}
          bots={fleet}
          label="Open another bot"
          onPick={(next) => {
            if (next !== bot.botId) router.push(ROUTES.bot(next));
          }}
        />
      </div>

      {/* The ring is the status read before any label — the chip beside it only names it */}
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            "size-[46px] shrink-0 overflow-hidden rounded-lg border-2 bg-surface",
            STATUS_RING_CLASS[status],
          )}
        >
          {bot.image && (
            // biome-ignore lint/performance/noImgElement: a roblox cdn url, not a bundled asset
            <img alt="" className="size-full object-cover" src={bot.image} />
          )}
        </span>

        <div className="flex flex-col gap-1">
          <h2 className="font-bold text-[17px] leading-none tracking-[-0.015em]">
            {bot.name}
          </h2>
          {/* Label dropped: the thumb position already says it, and the confirm still guards it */}
          <Switch
            aria-label={
              bot.enabled ? `Disable ${bot.name}` : `Enable ${bot.name}`
            }
            isDisabled={setEnabled.isPending}
            isSelected={bot.enabled}
            onChange={confirmSetEnabled}
          >
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
            </Switch.Content>
          </Switch>
        </div>
      </div>

      {/* Not aria-hidden: the ring beside it is colour-only, so this is the only status a screen
          reader can reach */}
      <span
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
        {/* Absent rather than disabled without a link code — there is nothing to join */}
        {joinDeepLink && joinWebUrl && (
          <div className="flex items-center p-1 rounded-[7px] bg-surface">
            {/* Anchors, not buttons: only a real link hands a custom scheme to the OS */}
            <a
              className={cn(
                JOIN_LINK_CLASS,
                "rounded-none rounded-l-[7px] ps-2.5 pe-2",
              )}
              href={joinDeepLink}
            >
              <GameControllerIcon size={13} />
              Join lobby
            </a>
            <span aria-hidden className="h-[15px] w-px shrink-0 bg-white/25" />
            <a
              aria-label="Open the lobby on roblox.com"
              className={cn(
                JOIN_LINK_CLASS,
                "rounded-none rounded-r-[7px] px-2",
              )}
              href={joinWebUrl}
              rel="noopener"
              target="_blank"
            >
              <ArrowSquareOutIcon size={13} />
            </a>
          </div>
        )}

        <div className="flex items-center rounded-[7px] bg-surface p-1">
          <GatedButton
            className={cn(JOIN_LINK_CLASS, "rounded-[5px] px-2.5")}
            gate={adminGate(isAdmin(role), "Opening a host session")}
            icon={MonitorArrowUpIcon}
            label="Open host"
            onRun={() => openRdp(host, bot)}
            variant="secondary"
          />
        </div>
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

  const diagnosis = diagnose(bot, host, fleet, now);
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
      gate: commandGate(canRun(role, "restartBot"), "Restart bot", bot, host),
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
      gate: commandGate(
        canRun(role, "resetVipServer"),
        "Reset VIP + restart",
        bot,
        host,
      ),
      run: () =>
        openConfirm({
          title: `Reset ${bot.name}'s VIP server and restart?`,
          sub: "Rotates the join code, kicks everyone inside, then relaunches so the bot rejoins on the new code.",
          cta: "Reset VIP + restart",
          impacts,
          // Chained: the relaunch is only worth running once the new join code is persisted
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
      gate: commandGate(
        canRun(role, "restartEmulator"),
        "Power-cycle emulator",
        bot,
        host,
      ),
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
  };

  return (
    <section className={cn("rounded-lg border p-pane", DIAGNOSIS_SKIN[status])}>
      <div className="flex items-center gap-2">
        <FirstAidKitIcon
          aria-hidden
          className={STATUS_TEXT_CLASS[status]}
          size={16}
        />
        <h2 className="font-bold text-[13px]">{diagnosis.headline}</h2>
      </div>
      <p className="mt-2 max-w-[78ch] text-[12.5px] text-muted leading-[1.6]">
        {diagnosis.explanation}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <GatedButton
          gate={handlers[diagnosis.fix.kind].gate}
          icon={FIX_ICONS[diagnosis.fix.icon]}
          label={diagnosis.fix.label}
          onRun={handlers[diagnosis.fix.kind].run}
          variant="primary"
        />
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

// No meter at all — a 0% bar reads as an exhausted budget, not as an unmeasured one
function Unreported({ reason }: { reason: string }) {
  return (
    <div>
      <div className="font-semibold text-[11px] text-muted">{NOT_REPORTED}</div>
      <p className="mt-[5px] text-[10.5px] text-muted">{reason}</p>
    </div>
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

function ListsPanel({ bot }: { bot: BotState }) {
  const lists = bot.snapshot?.lists ?? null;

  return (
    <Panel meta="per account" title="Account lists">
      <div className="p-pane">
        <div className="flex flex-col gap-2.5">
          {lists === null ? (
            <Unreported reason={LISTS_UNREPORTED} />
          ) : (
            <ListMeters lists={lists} />
          )}
        </div>
      </div>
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
  const unwire = useUnwireBot();
  const openConfirm = useOverlaysStore((state) => state.openConfirm);

  const lists = bot.snapshot?.lists ?? null;
  const blocklistImpact: Impact =
    lists === null
      ? {
          text: `Every account on the list is unblocked, paced at ${ROBLOX_UNBLOCK_RATE_LIMIT} per 60s — nothing reports how many that is`,
          severity: "unknown",
        }
      : {
          text: `${pluralize(lists.blocklist, "account")} to unblock, paced at ${ROBLOX_UNBLOCK_RATE_LIMIT} per 60s`,
          severity: "ok",
        };

  const cleanupImpact: Impact =
    lists === null
      ? {
          text: `Both lists sweep back under ${LIST_CLEANUP_THRESHOLD} entries — neither size is reported`,
          severity: "unknown",
        }
      : {
          text: `Friends ${lists.friends} and blocklist ${lists.blocklist} sweep back under ${LIST_CLEANUP_THRESHOLD} entries`,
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
      gate: commandGate(canRun(role, "clearLobby"), "Clear lobby", bot, host),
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
      gate: commandGate(
        canRun(role, "clearBlocklist"),
        "Clear blocklist",
        bot,
        host,
      ),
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
      gate: commandGate(canRun(role, "cleanupBot"), "Cleanup", bot, host),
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
      gate: commandGate(
        canRun(role, "syncBotInventory"),
        "Sync inventory",
        bot,
        host,
      ),
      run: () =>
        runCommand.mutate({ name: "syncBotInventory", botId: bot.botId }),
    },
    {
      label: "Clear inventory",
      icon: EraserIcon,
      // Not commandGate: a disabled bot — the only kind this runs on — usually has no snapshot
      gate:
        adminGate(
          canRun(role, "clearBotInventory"),
          "Clearing the inventory",
        ) ??
        (bot.enabled
          ? {
              title: "Bot is enabled",
              body: `${bot.name} still syncs, so its snapshot is live stock — disable it first`,
            }
          : null),
      run: () =>
        openConfirm({
          title: `Clear ${bot.name}'s inventory?`,
          sub: "Empties the redis snapshot this bot still counts towards site stock, then republishes the quantity of every item it held.",
          cta: "Clear inventory",
          impacts: [
            {
              text: "Site stock drops by everything this bot was holding",
              severity: "warn",
            },
            {
              text: "Nothing on the emulator is touched — enabling it and syncing puts the snapshot back",
              severity: "ok",
            },
          ],
          onRun: () =>
            runCommand.mutate({
              name: "clearBotInventory",
              botId: bot.botId,
            }),
        }),
    },
    {
      label: "Unwire emulator",
      icon: LinkBreakIcon,
      // Writes the bot row, so it needs no live bot and no host — only the roster. A bot with no port
      // is still on a host, and taking it off that host is exactly what this is for.
      gate:
        adminGate(isAdmin(role), "Unwiring a bot") ??
        (bot.adbPort === null && bot.ip === UNWIRED_BOT_IP
          ? {
              title: "Nothing wired",
              body: `${bot.name} already has no host and no emulator`,
            }
          : null),
      run: () =>
        openConfirm({
          title: `Unwire ${bot.name}?`,
          sub: `Clears the host and the adb port, so ${bot.name} belongs to no emulator and no host until it is wired again.`,
          cta: "Unwire bot",
          impacts: [
            {
              text: `Its host goes from ${formatHostPort(host.label, bot.adbPort)} to none, so it drops off that host's board`,
              severity: "danger",
            },
            {
              text: "The reconnect loop stops dialling that emulator — the bot cannot come back online until it is wired again",
              severity: "danger",
            },
            {
              text: "Nothing on the emulator is touched; it keeps running whatever it was running",
              severity: "ok",
            },
          ],
          onRun: () => unwire.mutate(bot.botId),
        }),
    },
    {
      label: "Reset VIP server",
      icon: KeyIcon,
      gate: commandGate(
        canRun(role, "resetVipServer"),
        "Reset VIP server",
        bot,
        host,
      ),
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
      // No gateway command reads the journal back yet — visible and inert rather than fake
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

  const { bot } = data;
  const host = fleet.hosts.find((entry) => entry.ip === bot.ip);
  if (!host) {
    return (
      <EmptyState
        message={`${bot.host} is not in this read of the roster, and this bot's diagnosis is written against its host. The next poll will pick it up.`}
      />
    );
  }

  const role = operator?.role ?? "none";
  const status = deriveBotStatus(bot);

  // Reading a lobby is a live round trip into the bot — a closed socket can only time out
  const socketOpen = Boolean(bot.snapshot?.ws.open);

  return (
    <div className="flex flex-col gap-3">
      <BotHeader
        bot={bot}
        fleet={fleet.bots}
        host={host}
        role={role}
        status={status}
      />

      {/* Never behind a tab: it is the answer the operator opened this page for */}
      <DiagnosisPanel
        bot={bot}
        fleet={fleet.bots}
        host={host}
        now={now}
        role={role}
        status={status}
      />

      <Tabs defaultSelectedKey="signals">
        <Tabs.ListContainer>
          <Tabs.List aria-label={`${bot.name} detail`}>
            <Tabs.Tab id="signals">
              Signals
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="limits">
              Limits
              <Tabs.Indicator />
            </Tabs.Tab>
            {/* Enabled off the snapshot's leg, so the tab is live the moment a trade starts */}
            <Tabs.Tab id="trade" isDisabled={!bot.snapshot?.trade}>
              Trade
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="lobby" isDisabled={!socketOpen}>
              Lobby
              <Tabs.Indicator />
            </Tabs.Tab>
            {/* Redis + Postgres, so it reads the same whether the bot is up or not */}
            <Tabs.Tab id="inventory">
              Inventory
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="cookies" isDisabled={!isAdmin(role)}>
              Cookies
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="actions">
              Actions
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>

        <Tabs.Panel className="pt-3" id="signals">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-grid">
            {buildSignals(bot, now).map((signal) => (
              <SignalCard key={signal.label} signal={signal} />
            ))}
          </div>
        </Tabs.Panel>

        <Tabs.Panel className="pt-3" id="limits">
          <ListsPanel bot={bot} />
        </Tabs.Panel>

        <Tabs.Panel className="pt-3" id="trade">
          <TradePanel botId={bot.botId} now={now} />
        </Tabs.Panel>

        <Tabs.Panel className="pt-3" id="lobby">
          <LobbyPanel bot={bot} host={host} />
        </Tabs.Panel>

        <Tabs.Panel className="pt-3" id="inventory">
          <InventoryPanel botId={bot.botId} />
        </Tabs.Panel>

        <Tabs.Panel className="pt-3" id="cookies">
          <CookiesPanel botId={bot.botId} />
        </Tabs.Panel>

        <Tabs.Panel className="pt-3" id="actions">
          <ActionsPanel bot={bot} host={host} now={now} role={role} />
        </Tabs.Panel>
      </Tabs>
    </div>
  );
}
