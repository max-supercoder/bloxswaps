"use client";

import {
  EMULATOR_REBOOT_ON_ATTEMPT,
  LIST_CLEANUP_THRESHOLD,
} from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import { CreateBotDialog } from "@botops/src/components/emulators/create-bot-dialog";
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
import { NOT_REPORTED } from "@botops/src/constants/read-model";
import {
  SEVERITY_TEXT_CLASS,
  STATUS_TRIAGE_RANK,
} from "@botops/src/constants/status";
import { useSetBotEnabled } from "@botops/src/hooks/bots/useBotMutations";
import { useRunCommand } from "@botops/src/hooks/commands/useCommandMutations";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import type { AccessGate } from "@botops/src/lib/access";
import {
  ADMIN_ONLY_TOOLTIP,
  adminGate,
  adminOnlyToastBody,
  canRun,
  commandGate,
  isAdmin,
} from "@botops/src/lib/access";
import {
  deriveBotStatus,
  heartbeatSeverity,
  lobbyCountSeverity,
  needsAttention,
  recoverySeverity,
  tradeElapsedSeverity,
} from "@botops/src/lib/bot-status";
import {
  formatHostPort,
  pluralize,
  secondsSince,
} from "@botops/src/lib/format";
import { describeImpact } from "@botops/src/lib/impact";
import { planStaggeredRestart } from "@botops/src/lib/stagger";
import { useFeedStore } from "@botops/src/stores/feed";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import { useSelectionStore } from "@botops/src/stores/selection";
import type { BotCommandName } from "@botops/src/types/bot-command";
import type { BotState } from "@botops/src/types/bot-state";
import type { BotStatus } from "@botops/src/types/bot-status";
import type { OperatorRole } from "@botops/src/types/connection";
import type { HostState } from "@botops/src/types/host-state";
import type { Severity } from "@botops/src/types/severity";
import {
  Button,
  Checkbox,
  cn,
  Input,
  Switch,
  TextField,
  Tooltip,
} from "@heroui/react";
import {
  ArrowClockwiseIcon,
  ArrowRightIcon,
  CircleNotchIcon,
  KeyIcon,
  MagnifyingGlassIcon,
  MonitorArrowUpIcon,
  UserPlusIcon,
} from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";

const COLUMNS =
  "28px minmax(150px,1.4fr) 122px 74px 104px 86px 86px 128px 96px 96px";

const FLEET_TABLE_MIN_WIDTH_PX = 1080;

type FleetFilter = BotStatus | "all" | "attention" | "disabled";
type SortKey = "name" | "status" | "host" | "heartbeat";
type SortDirection = "ascending" | "descending";

// `unmeasurable`: nothing records the field. `unreported`: no bot in this load has published it
interface FleetFilterChip {
  key: FleetFilter;
  label: string;
  unmeasurable?: string;
  unreported?: { reports: (bot: BotState) => boolean; note: string };
}

const FILTERS: FleetFilterChip[] = [
  { key: "all", label: "All" },
  { key: "attention", label: "Needs attention" },
  { key: "live", label: "Live" },
  { key: "idle", label: "Not in game" },
  {
    key: "drift",
    label: "Not in its server",
    unreported: {
      // A session with a null inOwnServer is a bot we know is in a game but cannot place
      reports: ({ snapshot }) =>
        (snapshot?.session?.inOwnServer ?? null) !== null,
      note: "No bot is reporting which server it is in, so a drifted bot cannot be told from a healthy one. This count stays at zero until one does.",
    },
  },
  { key: "unknown", label: "No data" },
  { key: "disabled", label: "Disabled" },
];

const chipNote = (chip: FleetFilterChip, bots: BotState[]) => {
  if (chip.unmeasurable) return chip.unmeasurable;
  if (chip.unreported && !bots.some(chip.unreported.reports)) {
    return chip.unreported.note;
  }
  return undefined;
};

const AGE_TEXT_CLASS: Record<Severity, string> = {
  ok: "text-foreground",
  warn: "text-warning",
  danger: "text-danger",
  unknown: "text-muted",
};

const QUIET_TEXT_CLASS: Record<Severity, string> = {
  ok: "text-muted",
  warn: "text-warning",
  danger: "text-danger",
  unknown: "text-muted",
};

const BULK_BUTTON_CLASS = "h-[27px] px-2.5 text-[11.5px]";

// `host` is undefined only for a bot added between the two queries the fleet payload is read with
interface FleetRow {
  bot: BotState;
  status: BotStatus;
  host: HostState | undefined;
}

const chipStatus = (key: FleetFilter): BotStatus | undefined =>
  key === "all" || key === "attention" || key === "disabled" ? undefined : key;

const matchesFilter = (
  filter: FleetFilter,
  bot: BotState,
  status: BotStatus,
) => {
  if (filter === "all") return true;
  if (filter === "disabled") return !bot.enabled;
  if (filter === "attention") return needsAttention(bot, status);
  return filter === status;
};

const matchesQuery = (bot: BotState, needle: string) =>
  `${bot.name} ${bot.botId} ${bot.host} ${bot.ip} ${bot.linkCode ?? ""}`
    .toLowerCase()
    .includes(needle);

const heartbeatAge = ({ snapshot }: BotState, now: number) => {
  const lastPongAt = snapshot?.ws.lastPongAt ?? null;
  return lastPongAt === null ? null : secondsSince(lastPongAt, now);
};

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

const UNREPORTED_CELL = { text: NOT_REPORTED, ink: "text-muted" };

const heartbeatCell = (bot: BotState, now: number) => {
  if (!bot.snapshot) return UNREPORTED_CELL;
  if (!bot.snapshot.ws.open) return { text: "—", ink: "text-muted" };

  const age = heartbeatAge(bot, now);
  return {
    text: age === null ? NOT_REPORTED : `${age}s`,
    ink: AGE_TEXT_CLASS[heartbeatSeverity(age)],
  };
};

// The bot counts itself, so an absent lobby is a lobby gone — never a count of 0
const lobbyCell = ({ snapshot }: BotState, now: number) => {
  if (!snapshot) return UNREPORTED_CELL;
  if (!snapshot.ws.open) return { text: "—", ink: "text-muted" };
  if (!snapshot.lobby) return { text: "no lobby", ink: "text-muted" };

  const severity = lobbyCountSeverity(
    secondsSince(snapshot.lobby.reconciledAt, now),
  );
  return {
    text:
      severity === "ok"
        ? String(snapshot.lobby.count)
        : `${snapshot.lobby.count} ·stale`,
    ink: AGE_TEXT_CLASS[severity],
  };
};

const tradeCell = ({ snapshot }: BotState, now: number) => {
  if (!snapshot) return UNREPORTED_CELL;
  if (!snapshot.trade) return { text: "idle", ink: "text-muted" };

  const { robloxUsername, startedAt } = snapshot.trade;
  const elapsed = startedAt === null ? null : secondsSince(startedAt, now);
  return {
    text: elapsed === null ? robloxUsername : `${elapsed}s ${robloxUsername}`,
    ink: SEVERITY_TEXT_CLASS[tradeElapsedSeverity(elapsed)],
  };
};

const recoveryText = (bot: BotState) => {
  const recovery = bot.snapshot?.recovery;
  if (!recovery) return NOT_REPORTED;
  if (recovery.reconnecting) return "Reconnecting";
  if (recovery.attempt > 0) {
    return `attempt ${recovery.attempt}/${EMULATOR_REBOOT_ON_ATTEMPT}`;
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
  const setEnabled = useSetBotEnabled(row.bot.botId);
  const pushToast = useOverlaysStore((state) => state.pushToast);
  const selected = useSelectionStore((state) =>
    state.selectedBotIds.has(row.bot.botId),
  );

  const { bot, status, host } = row;
  const busy = Boolean(bot.snapshot?.recovery?.reconnecting);

  const heartbeat = heartbeatCell(bot, now);
  const lobby = lobbyCell(bot, now);
  const trade = tradeCell(bot, now);

  const openBot = () => router.push(ROUTES.bot(bot.botId));

  const confirmSetEnabled = (enabled: BotState["enabled"]) => {
    if (!isAdmin(role)) {
      pushToast({
        tone: "warning",
        title: ADMIN_ONLY_TOOLTIP,
        body: adminOnlyToastBody(
          enabled ? "Enabling a bot" : "Disabling a bot",
        ),
      });
      return;
    }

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
        { text: "Reversible from this row", severity: "ok" },
      ],
      cta: enabled ? "Enable" : "Disable",
      onRun: () => setEnabled.mutate(enabled),
    });
  };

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

      {/* Parked in the DB, not a runtime state — the reconnect loop skips a disabled bot entirely */}
      <Switch
        aria-label={`${bot.enabled ? "Disable" : "Enable"} ${bot.name}`}
        className="justify-self-start"
        isDisabled={setEnabled.isPending}
        isSelected={bot.enabled}
        onChange={() => confirmSetEnabled(!bot.enabled)}
      >
        <Switch.Content>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
        </Switch.Content>
      </Switch>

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
      <span
        className={cn(
          "truncate tabular-nums",
          QUIET_TEXT_CLASS[
            recoverySeverity(bot.snapshot?.recovery?.attempt ?? null)
          ],
        )}
      >
        {recoveryText(bot)}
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
  gate,
  onRun,
}: {
  label: string;
  gate: AccessGate | null;
  onRun: () => void;
}) {
  const pushToast = useOverlaysStore((state) => state.pushToast);

  const button = (
    <Button
      aria-disabled={gate !== null}
      className={cn(BULK_BUTTON_CLASS, gate && "opacity-50")}
      onPress={() => {
        if (gate) {
          pushToast({ tone: "warning", title: gate.title, body: gate.body });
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

  if (!gate) return button;

  return (
    <Tooltip delay={0}>
      {button}
      <Tooltip.Content>{gate.title}</Tooltip.Content>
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
  const runCommand = useRunCommand();
  const openConfirm = useOverlaysStore((state) => state.openConfirm);
  const clear = useSelectionStore((state) => state.clear);

  const bots = selected.map((row) => row.bot);
  const count = bots.length;

  // One bot publishing nothing makes the whole summed impact a guess
  const unreported = bots.filter((bot) => bot.snapshot === null).length;
  const bulkGate = (command: BotCommandName, action: string) => {
    const denied = adminGate(canRun(role, command), action);
    if (denied) return denied;
    if (unreported === 0) return null;
    return {
      title: "Not reporting",
      body: `${pluralize(unreported, "bot")} in the selection published no state, so we cannot say what ${action.toLowerCase()} would touch.`,
    };
  };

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
          gate={bulkGate("staggeredRestart", "Restarting a selection")}
          label="Restart"
          onRun={restart}
        />
        <BulkAction
          gate={bulkGate("cleanupBot", "Cleaning up a selection")}
          label="Cleanup"
          onRun={cleanup}
        />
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
  const { data, error, isPending } = useFleet();
  const { data: operator } = useOperator();
  const now = useFeedStore((state) => state.lastGoodAt);
  const selectedBotIds = useSelectionStore((state) => state.selectedBotIds);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FleetFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("status");
  const [sortDirection, setSortDirection] =
    useState<SortDirection>("ascending");
  const [botCreating, setBotCreating] = useState(false);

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
        matchesFilter(filter, row.bot, row.status) &&
        matchesQuery(row.bot, needle),
    )
    .sort((a, z) => compare(a, z, sortKey, now) * direction);

  // The whole fleet, not the filtered view — narrowing the table must not shrink a bulk action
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

        {FILTERS.map((item) => ({
          item,
          count: rows.filter((row) =>
            matchesFilter(item.key, row.bot, row.status),
          ).length,
        }))
          // "All" and the current filter always stay, or the chips shuffle under the cursor
          .filter(
            ({ item, count }) =>
              count > 0 || item.key === "all" || item.key === filter,
          )
          .map(({ item, count }) => (
            <FilterChip
              key={item.key}
              active={filter === item.key}
              count={count}
              label={item.label}
              onSelect={() => setFilter(item.key)}
              status={chipStatus(item.key)}
              unmeasurable={chipNote(item, bots)}
            />
          ))}

        <div className="ml-auto flex items-center gap-2">
          <span className="text-[11px] text-muted tabular-nums">
            {visible.length} of {pluralize(bots.length, "bot")}
          </span>
          <Tooltip delay={0}>
            <Button
              isDisabled={!isAdmin(role)}
              className={cn(BULK_BUTTON_CLASS, "flex-none")}
              variant="secondary"
              onPress={() => setBotCreating(true)}
            >
              <UserPlusIcon className="size-3.5" />
              Add bot
            </Button>
            <Tooltip.Content>{ADMIN_ONLY_TOOLTIP}</Tooltip.Content>
          </Tooltip>
        </div>
      </div>

      {selected.length > 0 && (
        <SelectionBar now={now} role={role} selected={selected} />
      )}

      {visible.length === 0 ? (
        <EmptyState
          message={emptyMessage(isPending, Boolean(error), bots.length)}
        >
          {!isPending && !error && bots.length === 0 && (
            <Tooltip delay={0}>
              <Button
                isDisabled={!isAdmin(role)}
                size="sm"
                variant="primary"
                onPress={() => setBotCreating(true)}
              >
                Create the first bot
              </Button>
              <Tooltip.Content>{ADMIN_ONLY_TOOLTIP}</Tooltip.Content>
            </Tooltip>
          )}
        </EmptyState>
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
            <span>Enabled</span>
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

      {botCreating && (
        <CreateBotDialog
          hosts={data?.hosts ?? []}
          onClose={() => setBotCreating(false)}
        />
      )}
    </div>
  );
}
