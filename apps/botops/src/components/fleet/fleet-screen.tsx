"use client";

import type { BotCookieState } from "@bloxswaps/common";
import {
  EMULATOR_REBOOT_ON_ATTEMPT,
  LIST_CLEANUP_THRESHOLD,
} from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import {
  DataTable,
  DataTableBody,
  DataTableHeader,
  DataTableRow,
  DataTableSortButton,
} from "@botops/src/components/ui/data-table";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { FilterChip } from "@botops/src/components/ui/filter-chip";
import { StatusMarker } from "@botops/src/components/ui/status-marker";
import {
  FLEET_EMPTY_MESSAGE,
  FLEET_ERROR_MESSAGE,
  FLEET_LOADING_MESSAGE,
} from "@botops/src/constants/empty-states";
import { ROUTES } from "@botops/src/constants/nav";
import {
  ATTENTION_STATUSES,
  SEVERITY_TEXT_CLASS,
  STATUS_TRIAGE_RANK,
} from "@botops/src/constants/status";
import { useRunCommand } from "@botops/src/hooks/commands/useCommandMutations";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import type { AccessGate } from "@botops/src/lib/access";
import {
  ADMIN_ONLY_TOOLTIP,
  adminOnlyToastBody,
  canRun,
  commandGate,
  isAdmin,
} from "@botops/src/lib/access";
import {
  cookieSeverity,
  deriveBotStatus,
  heartbeatSeverity,
  lobbyCountSeverity,
  recoverySeverity,
  tradeElapsedSeverity,
} from "@botops/src/lib/bot-status";
import {
  formatHostPort,
  formatTimeLeft,
  pluralize,
  secondsSince,
  secondsUntil,
} from "@botops/src/lib/format";
import { describeImpact } from "@botops/src/lib/impact";
import { planStaggeredRestart } from "@botops/src/lib/stagger";
import { useFeedStore } from "@botops/src/stores/feed";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import { useSelectionStore } from "@botops/src/stores/selection";
import type { BotState } from "@botops/src/types/bot-state";
import type { BotStatus } from "@botops/src/types/bot-status";
import type { OperatorRole } from "@botops/src/types/connection";
import type { HostState } from "@botops/src/types/host-state";
import type { Severity } from "@botops/src/types/severity";
import { Button, Checkbox, cn, Input, TextField, Tooltip } from "@heroui/react";
import {
  ArrowClockwiseIcon,
  ArrowRightIcon,
  CircleNotchIcon,
  KeyIcon,
  MagnifyingGlassIcon,
  MonitorArrowUpIcon,
  QueueIcon,
} from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";

// ☐ · Bot · Status · Host · ♥ age · Lobby · Trade · Cookie · Recovery · Actions
const COLUMNS =
  "28px minmax(150px,1.4fr) 122px 104px 86px 86px 128px 88px 96px 96px";

// The fixed tracks above plus their gaps and the row padding — below this the grid would overflow
// the scroller instead of the scroller taking over
const FLEET_TABLE_MIN_WIDTH_PX = 1080;

// The same wording the host cards use for an unpublished metric — one phrase for "we have no reading"
const NOT_REPORTED = "Not reported";

type FleetFilter = BotStatus | "all" | "attention";
type SortKey = "name" | "status" | "host" | "heartbeat";
type SortDirection = "ascending" | "descending";

// These four chips select on a snapshot field a bot may or may not report, and a bot that reports
// nothing falls through to a healthy-looking status rather than into "No data" — so a bare 0 here
// reads as "checked, none found" when the truth is that nobody looked. `reports` answers whether one
// bot published the field and `note` replaces the count when no bot in the loaded fleet did.
// Derived per load rather than hardcoded: the chip starts counting the moment a producer publishes
// the field, and goes back to admitting it if that producer stops.
const FILTERS: {
  key: FleetFilter;
  label: string;
  unmeasurable?: { reports: (bot: BotState) => boolean; note: string };
}[] = [
  { key: "all", label: "All" },
  { key: "attention", label: "Needs attention" },
  { key: "live", label: "Live" },
  { key: "idle", label: "Not in game" },
  {
    key: "drift",
    label: "Wrong lobby",
    unmeasurable: {
      // A session with a null inOwnServer is a bot we know is in a game but cannot place
      reports: (bot) =>
        bot.session !== null && bot.session.inOwnServer !== null,
      note: "No bot is reporting which server it is in, so a drifted bot cannot be told from a healthy one. This count stays at zero until one does.",
    },
  },
  {
    key: "auth",
    label: "Cookie rejected",
    unmeasurable: {
      reports: (bot) => bot.cookie.state !== null,
      note: "No bot is reporting the health of its cookie rotation, so a rejected cookie shows as the bot simply being up.",
    },
  },
  {
    key: "captcha",
    label: "Captcha",
    unmeasurable: {
      reports: (bot) => bot.captcha !== null,
      note: "No bot is reporting whether it is sitting on a captcha, so this count stays at zero until one does.",
    },
  },
  {
    key: "drain",
    label: "Draining",
    unmeasurable: {
      reports: (bot) => bot.drain !== null,
      note: "No bot is reporting whether it is draining, so one taking no new trades looks like any other.",
    },
  },
  { key: "unknown", label: "No data" },
];

// A healthy age is not good news, just normal — only lateness earns a colour. An age nobody
// measured earns none either: a tint would make it look like a reading we took.
const AGE_TEXT_CLASS: Record<Severity, string> = {
  ok: "text-foreground",
  warn: "text-warning",
  danger: "text-danger",
  unknown: "text-muted",
};

// Cookie and recovery stay quiet until something is actually wrong
const QUIET_TEXT_CLASS: Record<Severity, string> = {
  ok: "text-muted",
  warn: "text-warning",
  danger: "text-danger",
  unknown: "text-muted",
};

const BULK_BUTTON_CLASS = "h-[27px] px-2.5 text-[11.5px]";

// The host snapshot has a 60s ttl, so a reporting bot can outlive its host's record
interface FleetRow {
  bot: BotState;
  status: BotStatus;
  host: HostState | undefined;
}

const chipStatus = (key: FleetFilter): BotStatus | undefined =>
  key === "all" || key === "attention" ? undefined : key;

const matchesFilter = (filter: FleetFilter, status: BotStatus) => {
  if (filter === "all") return true;
  if (filter === "attention") return ATTENTION_STATUSES.has(status);
  return filter === status;
};

const matchesQuery = (bot: BotState, needle: string) =>
  `${bot.name} ${bot.botId} ${bot.host} ${bot.ip} ${bot.linkCode ?? ""}`
    .toLowerCase()
    .includes(needle);

// Null when the pong carried no timestamp — that is an age we never took, not an age of zero
const heartbeatAge = (bot: BotState, now: number) =>
  bot.ws.lastPongAt === null ? null : secondsSince(bot.ws.lastPongAt, now);

const compare = (a: FleetRow, z: FleetRow, key: SortKey, now: number) => {
  if (key === "name") return a.bot.name.localeCompare(z.bot.name);
  if (key === "host") {
    return (
      a.bot.host.localeCompare(z.bot.host) ||
      (a.bot.adbPort ?? 0) - (z.bot.adbPort ?? 0)
    );
  }
  if (key === "heartbeat") {
    const left = heartbeatAge(a.bot, now);
    const right = heartbeatAge(z.bot, now);
    // Rows with no age sort past every real reading rather than leading as the freshest
    if (left === null) return right === null ? 0 : 1;
    if (right === null) return -1;
    return left - right;
  }
  return (
    STATUS_TRIAGE_RANK[a.status] - STATUS_TRIAGE_RANK[z.status] ||
    a.bot.name.localeCompare(z.bot.name)
  );
};

// A closed socket has no beat to age. An open one still needs a pong timestamp to have one.
const heartbeatCell = (bot: BotState, now: number) => {
  if (!bot.ws.open) return { text: "—", ink: "text-muted" };

  const age = heartbeatAge(bot, now);
  return {
    text: age === null ? NOT_REPORTED : `${age}s`,
    ink: AGE_TEXT_CLASS[heartbeatSeverity(age)],
  };
};

// bot:<id>:lobby is rewritten on every lobby check and the bot counts itself, so an absent key on a
// live bot means the lobby is gone — never a count of 0, and never a count we simply missed.
const lobbyCell = (bot: BotState, now: number) => {
  if (!bot.ws.open) return { text: "—", ink: "text-muted" };
  if (!bot.lobby) return { text: "no lobby", ink: "text-muted" };

  const severity = lobbyCountSeverity(
    secondsSince(bot.lobby.reconciledAt, now),
  );
  return {
    text:
      severity === "ok" ? String(bot.lobby.count) : `${bot.lobby.count} ·stale`,
    ink: AGE_TEXT_CLASS[severity],
  };
};

// A leg with no start time still names its counterparty — bot_trade carries no column to age it,
// and a "0s" would read as a trade that just opened rather than one we cannot time.
const tradeCell = (bot: BotState, now: number) => {
  if (!bot.trade) return { text: "idle", ink: "text-muted" };

  const elapsed =
    bot.trade.startedAt === null
      ? null
      : secondsSince(bot.trade.startedAt, now);
  return {
    text:
      elapsed === null
        ? bot.trade.robloxUsername
        : `${elapsed}s ${bot.trade.robloxUsername}`,
    ink: SEVERITY_TEXT_CLASS[tradeElapsedSeverity(elapsed)],
  };
};

// "401" · "4d left" · "3 ok" — the rotation size unless the cookie is in trouble. A bot that reports
// no state has not had its cookies checked, so the cell must not sign the rotation off as "ok".
const cookieText = (cookie: BotCookieState, now: number) => {
  if (cookie.state === null) return NOT_REPORTED;
  if (cookie.state === "rejected") return "401";
  if (cookie.state === "expiring" && cookie.expiresAt !== null) {
    return formatTimeLeft(secondsUntil(cookie.expiresAt, now));
  }
  return `${cookie.inRotation} ok`;
};

// A live operation wins over the attempt counter — it is what the row is doing right now
const recoveryText = (bot: BotState, host: HostState | undefined) => {
  if (host?.restartQueue?.running === bot.botId) return "Power-cycling";
  if (host?.restartQueue?.queued.includes(bot.botId)) return "Queued";
  if (!bot.recovery) return NOT_REPORTED;
  if (bot.recovery.reconnecting) return "Reconnecting";
  if (bot.recovery.attempt > 0) {
    return `attempt ${bot.recovery.attempt}/${EMULATOR_REBOOT_ON_ATTEMPT}`;
  }
  return "—";
};

// A failed read and a dark fleet both render an empty table, and only one of them is an incident
const emptyMessage = (loading: boolean, failed: boolean, fleetSize: number) => {
  if (loading) return FLEET_LOADING_MESSAGE;
  if (failed) return FLEET_ERROR_MESSAGE;
  if (fleetSize === 0) return FLEET_EMPTY_MESSAGE;
  return "No bot matches this filter";
};

function RowAction({
  label,
  icon,
  gate,
  onRun,
}: {
  label: string;
  icon: ReactNode;
  gate: AccessGate | null;
  onRun: () => void;
}) {
  const pushToast = useOverlaysStore((state) => state.pushToast);

  return (
    <button
      aria-disabled={gate !== null}
      aria-label={label}
      className={cn(
        "grid size-6 place-items-center rounded-[6px] border border-border bg-surface text-foreground transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]",
        gate && "opacity-50",
      )}
      data-btn
      onClick={() => {
        if (gate) {
          pushToast({ tone: "warning", title: gate.title, body: gate.body });
          return;
        }
        onRun();
      }}
      title={gate ? gate.title : label}
      type="button"
    >
      {icon}
    </button>
  );
}

function FleetTableRow({
  row,
  now,
  role,
}: {
  row: FleetRow;
  now: number;
  role: OperatorRole;
}) {
  const router = useRouter();
  const runCommand = useRunCommand();
  const openConfirm = useOverlaysStore((state) => state.openConfirm);
  const openRdp = useOverlaysStore((state) => state.openRdp);
  const toggle = useSelectionStore((state) => state.toggle);
  const selected = useSelectionStore((state) =>
    state.selectedBotIds.has(row.bot.botId),
  );

  const { bot, status, host } = row;
  // Nothing publishes the restart queue, and a bot that reports no recovery state is not spinning
  // either. Not spinning claims nothing; the recovery cell is where the row admits it has no reading.
  const busy =
    host?.restartQueue?.running === bot.botId ||
    Boolean(bot.recovery?.reconnecting);

  const heartbeat = heartbeatCell(bot, now);
  const lobby = lobbyCell(bot, now);
  const trade = tradeCell(bot, now);

  const openBot = () => router.push(ROUTES.bot(bot.botId));

  return (
    <DataTableRow columns={COLUMNS} selected={selected}>
      <Checkbox
        aria-label={`Select ${bot.name}`}
        className="justify-self-start"
        isSelected={selected}
        onChange={() => toggle(bot.botId)}
      >
        <Checkbox.Control className="size-[13px] rounded-[3px]">
          <Checkbox.Indicator />
        </Checkbox.Control>
      </Checkbox>

      <div className="flex min-w-0 items-center gap-[7px]">
        <button
          className="min-w-0 cursor-pointer truncate font-semibold text-foreground transition-[filter] duration-fast ease-brand hover:brightness-[1.18]"
          data-btn
          onClick={openBot}
          type="button"
        >
          {bot.name}
        </button>
        {bot.lobbyOwner && (
          <span
            className="flex-none rounded-[4px] bg-surface px-1 py-px font-bold text-[9px] text-muted tracking-[0.05em]"
            title="Lobby owner"
          >
            OWNER
          </span>
        )}
        {busy && (
          <CircleNotchIcon
            aria-hidden
            className="flex-none animate-bo-spin text-accent"
            size={12}
          />
        )}
      </div>

      <StatusMarker status={status} />

      <span className="truncate font-mono text-[11px] text-muted">
        {formatHostPort(bot.host, bot.adbPort)}
      </span>

      <span className={cn("truncate tabular-nums", heartbeat.ink)}>
        {heartbeat.text}
      </span>
      <span className={cn("truncate tabular-nums", lobby.ink)}>
        {lobby.text}
      </span>
      <span className={cn("truncate tabular-nums", trade.ink)}>
        {trade.text}
      </span>
      {/* The rotation size is a real row count even when the health of those cookies is not */}
      <span
        className={cn(
          "truncate tabular-nums",
          QUIET_TEXT_CLASS[cookieSeverity(bot.cookie.state)],
        )}
        title={`${pluralize(bot.cookie.inRotation, "cookie")} in rotation`}
      >
        {cookieText(bot.cookie, now)}
      </span>
      <span
        className={cn(
          "truncate tabular-nums",
          QUIET_TEXT_CLASS[recoverySeverity(bot.recovery?.attempt ?? null)],
        )}
      >
        {recoveryText(bot, host)}
      </span>

      <div className="flex justify-self-end gap-1">
        <RowAction
          gate={commandGate(
            canRun(role, "restartBot"),
            "Restart bot",
            bot,
            host,
          )}
          icon={<ArrowClockwiseIcon size={13} />}
          label="Restart bot"
          onRun={() => {
            if (!host) return;
            openConfirm({
              title: `Restart ${bot.name}?`,
              sub: "Force-stop Roblox, re-push lua, inject cookie, rejoin the lobby.",
              cta: "Restart bot",
              impacts: describeImpact(bot, host, now),
              onRun: () =>
                runCommand.mutate({ name: "restartBot", botId: bot.botId }),
            });
          }}
        />
        <RowAction
          gate={commandGate(
            canRun(role, "resetVipServer"),
            "Reset VIP server",
            bot,
            host,
          )}
          icon={<KeyIcon size={13} />}
          label="Reset VIP server"
          onRun={() => {
            if (!host) return;
            openConfirm({
              title: `Reset ${bot.name}'s VIP server?`,
              sub: "Rotates the join code and kicks everyone currently inside.",
              cta: "Reset VIP server",
              impacts: describeImpact(bot, host, now),
              onRun: () =>
                runCommand.mutate({ name: "resetVipServer", botId: bot.botId }),
            });
          }}
        />
        <RowAction
          gate={commandGate(isAdmin(role), "Open host session", bot, host)}
          icon={<MonitorArrowUpIcon size={13} />}
          label="Open host session"
          onRun={() => {
            if (!host) return;
            openRdp(host, bot);
          }}
        />
        <RowAction
          gate={null}
          icon={<ArrowRightIcon size={13} />}
          label={`Open ${bot.name}`}
          onRun={openBot}
        />
      </div>
    </DataTableRow>
  );
}

function BulkAction({
  label,
  gated,
  onRun,
}: {
  label: string;
  gated: boolean;
  onRun: () => void;
}) {
  const pushToast = useOverlaysStore((state) => state.pushToast);

  const button = (
    <Button
      aria-disabled={gated}
      className={cn(BULK_BUTTON_CLASS, gated && "opacity-50")}
      onPress={() => {
        if (gated) {
          pushToast({
            tone: "warning",
            title: ADMIN_ONLY_TOOLTIP,
            body: adminOnlyToastBody(label),
          });
          return;
        }
        onRun();
      }}
      size="sm"
      variant="secondary"
    >
      {label}
    </Button>
  );

  if (!gated) return button;

  return (
    <Tooltip delay={0}>
      {button}
      <Tooltip.Content>{ADMIN_ONLY_TOOLTIP}</Tooltip.Content>
    </Tooltip>
  );
}

function SelectionBar({
  selected,
  now,
  role,
}: {
  selected: FleetRow[];
  now: number;
  role: OperatorRole;
}) {
  const router = useRouter();
  const runCommand = useRunCommand();
  const openConfirm = useOverlaysStore((state) => state.openConfirm);
  const clear = useSelectionStore((state) => state.clear);

  const bots = selected.map((row) => row.bot);
  const count = bots.length;
  const trading = bots.filter((bot) => bot.trade !== null).length;

  const restart = () =>
    openConfirm({
      title: `Restart ${pluralize(count, "bot")}?`,
      sub: "Paced one power-cycle per host, and any bot holding a trade goes last.",
      cta: `Restart ${count}`,
      impacts: [
        {
          text: `${pluralize(count, "bot")} restart over ${pluralize(planStaggeredRestart(bots).length, "wave")}, one per host at a time`,
          severity: "ok",
        },
        // Only the lines that are not routine — a per-bot dump of 3 impacts each is unreadable
        ...selected.flatMap(({ bot, host }) =>
          host
            ? describeImpact(bot, host, now).filter(
                (impact) => impact.severity !== "ok",
              )
            : [],
        ),
      ],
      onRun: () =>
        runCommand.mutate({
          name: "staggeredRestart",
          botIds: bots.map((bot) => bot.botId),
        }),
    });

  const drain = () =>
    openConfirm({
      title: `Drain ${pluralize(count, "bot")}?`,
      sub: "Each one finishes the leg it is on and then takes no new trades.",
      cta: `Drain ${count}`,
      impacts: [
        {
          text: `${pluralize(count, "bot")} stop taking new trades — nobody is kicked and no lobby is dropped`,
          severity: "ok",
        },
        trading > 0
          ? {
              text: `${pluralize(trading, "bot")} finish the trade they are on first`,
              severity: "warn",
            }
          : {
              text: "No bot in the selection is holding a trade",
              severity: "ok",
            },
        {
          text: "Draining is reversible from each bot's detail screen",
          severity: "ok",
        },
      ],
      onRun: () => {
        for (const bot of bots) {
          runCommand.mutate({
            name: "setDrain",
            botId: bot.botId,
            drain: true,
          });
        }
      },
    });

  const cleanup = () =>
    openConfirm({
      title: `Clean up ${pluralize(count, "bot")}?`,
      sub: "Unfriend and unblock sweep across every account in the selection.",
      cta: `Clean up ${count}`,
      impacts: [
        {
          text: `${pluralize(count, "bot")} sweep their friends list and blocklist back under ${LIST_CLEANUP_THRESHOLD} entries`,
          severity: "ok",
        },
        {
          text: "The gateway acks the moment the sweep starts, so the counts settle over the next few minutes",
          severity: "warn",
        },
        { text: "Trades in flight are not touched", severity: "ok" },
      ],
      onRun: () => {
        for (const bot of bots) {
          runCommand.mutate({ name: "cleanupBot", botId: bot.botId });
        }
      },
    });

  return (
    <div className="flex animate-bo-in items-center gap-2 rounded-md border border-[color:color-mix(in_oklab,var(--accent)_34%,var(--border))] bg-[linear-gradient(90deg,color-mix(in_oklab,var(--accent)_12%,var(--overlay)),var(--overlay))] px-3 py-[9px]">
      <span className="font-semibold text-[11.5px]">{count} selected</span>
      <div className="ml-auto flex gap-1.5">
        <BulkAction
          gated={!canRun(role, "staggeredRestart")}
          label="Restart"
          onRun={restart}
        />
        <BulkAction
          gated={!canRun(role, "setDrain")}
          label="Drain"
          onRun={drain}
        />
        <BulkAction
          gated={!canRun(role, "cleanupBot")}
          label="Cleanup"
          onRun={cleanup}
        />
        <Button
          className={BULK_BUTTON_CLASS}
          onPress={() => router.push(ROUTES.compare)}
          size="sm"
          variant="primary"
        >
          Compare
        </Button>
        <Button
          className={cn(BULK_BUTTON_CLASS, "text-muted")}
          onPress={clear}
          size="sm"
          variant="ghost"
        >
          Clear
        </Button>
      </div>
    </div>
  );
}

export function FleetScreen() {
  const router = useRouter();
  const { data, error, isPending } = useFleet();
  const { data: operator } = useOperator();
  const now = useFeedStore((state) => state.lastGoodAt);
  const selectedBotIds = useSelectionStore((state) => state.selectedBotIds);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FleetFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("status");
  const [sortDirection, setSortDirection] =
    useState<SortDirection>("ascending");

  const role = operator?.role ?? "none";
  const bots = data?.bots ?? [];
  const hostsByIp = new Map<Bot["ip"], HostState>(
    (data?.hosts ?? []).map((host) => [host.ip, host]),
  );

  const rows: FleetRow[] = bots.map((bot) => ({
    bot,
    status: deriveBotStatus(bot),
    host: hostsByIp.get(bot.ip),
  }));

  const needle = query.trim().toLowerCase();
  const direction = sortDirection === "ascending" ? 1 : -1;
  const visible = rows
    .filter(
      (row) =>
        matchesFilter(filter, row.status) && matchesQuery(row.bot, needle),
    )
    .sort((a, z) => compare(a, z, sortKey, now) * direction);

  // Resolved against the whole fleet, not the filtered view, so narrowing the table never
  // silently shrinks what a bulk action is about to touch.
  const selected = rows.filter((row) => selectedBotIds.has(row.bot.botId));

  const sortBy = (key: SortKey) => {
    setSortDirection(
      key === sortKey && sortDirection === "ascending"
        ? "descending"
        : "ascending",
    );
    setSortKey(key);
  };

  const directionOf = (key: SortKey) =>
    sortKey === key ? sortDirection : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex h-[30px] min-w-[240px] items-center gap-[7px] rounded-[8px] border border-border bg-surface px-2.5">
          <MagnifyingGlassIcon
            aria-hidden
            className="flex-none text-muted"
            size={14}
          />
          <TextField
            aria-label="Filter bots"
            className="min-w-0 flex-1"
            onChange={setQuery}
            value={query}
          >
            <Input
              className="h-auto min-h-0 border-0 bg-transparent px-0 text-[12px] shadow-none"
              placeholder="Filter by name, host, id or join code"
            />
          </TextField>
        </div>

        {FILTERS.map((item) => (
          <FilterChip
            key={item.key}
            active={filter === item.key}
            count={
              rows.filter((row) => matchesFilter(item.key, row.status)).length
            }
            label={item.label}
            onSelect={() => setFilter(item.key)}
            status={chipStatus(item.key)}
            unmeasurable={
              item.unmeasurable && !bots.some(item.unmeasurable.reports)
                ? item.unmeasurable.note
                : undefined
            }
          />
        ))}

        <div className="ml-auto flex items-center gap-2">
          <span className="text-[11px] text-muted tabular-nums">
            {visible.length} of {pluralize(bots.length, "bot")}
          </span>
          <Button
            className="h-[30px] px-2.5 text-[11.5px]"
            onPress={() => router.push(ROUTES.stagger)}
            size="sm"
            variant="secondary"
          >
            <QueueIcon size={14} />
            Staggered restart
          </Button>
        </div>
      </div>

      {selected.length > 0 && (
        <SelectionBar now={now} role={role} selected={selected} />
      )}

      {visible.length === 0 ? (
        <EmptyState
          message={emptyMessage(isPending, Boolean(error), bots.length)}
        />
      ) : (
        <DataTable
          ariaLabel="Fleet"
          minWidthPx={FLEET_TABLE_MIN_WIDTH_PX}
          stripe
        >
          <DataTableHeader columns={COLUMNS}>
            <span />
            <DataTableSortButton
              direction={directionOf("name")}
              onSort={() => sortBy("name")}
            >
              Bot
            </DataTableSortButton>
            <DataTableSortButton
              direction={directionOf("status")}
              onSort={() => sortBy("status")}
            >
              Status
            </DataTableSortButton>
            <DataTableSortButton
              direction={directionOf("host")}
              onSort={() => sortBy("host")}
            >
              Host
            </DataTableSortButton>
            <DataTableSortButton
              direction={directionOf("heartbeat")}
              onSort={() => sortBy("heartbeat")}
            >
              <span aria-hidden>♥ age</span>
              <span className="sr-only">Heartbeat age</span>
            </DataTableSortButton>
            <span>Lobby</span>
            <span>Trade</span>
            <span>Cookie</span>
            <span>Recovery</span>
            <span className="justify-self-end">Actions</span>
          </DataTableHeader>

          <DataTableBody>
            {visible.map((row) => (
              <FleetTableRow
                key={row.bot.botId}
                now={now}
                role={role}
                row={row}
              />
            ))}
          </DataTableBody>
        </DataTable>
      )}
    </div>
  );
}
