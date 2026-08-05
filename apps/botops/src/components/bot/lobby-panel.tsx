"use client";

import {
  MESSAGE_TEMPLATES,
  MM2_LOBBY_MAX_PLAYERS,
  ROBLOX_BLOCK_RATE_LIMIT,
} from "@bloxswaps/common";
import type { User } from "@bloxswaps/database";
import {
  DataTable,
  DataTableBody,
  DataTableHeader,
  DataTableRow,
} from "@botops/src/components/ui/data-table";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { Panel } from "@botops/src/components/ui/panel";
import {
  LOBBY_PLAYER_STATE_LABELS,
  LOBBY_PLAYER_STATE_MARKER,
  MESSAGE_TEMPLATE_ORDER,
  OPERATOR_MESSAGE_TYPES,
  robloxProfileUrl,
} from "@botops/src/constants/lobby";
import { NOT_REPORTED } from "@botops/src/constants/read-model";
import {
  SEVERITY_TEXT_CLASS,
  STATUS_TEXT_CLASS,
} from "@botops/src/constants/status";
import {
  useBlocklist,
  useBlockUser,
} from "@botops/src/hooks/blocks/useBlockQueries";
import { useRunCommand } from "@botops/src/hooks/commands/useCommandMutations";
import { useLobbyPlayers } from "@botops/src/hooks/lobby/useLobbyQuery";
import { useOperator } from "@botops/src/hooks/operator/useOperatorQuery";
import {
  ADMIN_ONLY_TOOLTIP,
  adminOnlyToastBody,
  canRun,
} from "@botops/src/lib/access";
import {
  lobbyCountSeverity,
  tradeElapsedSeverity,
} from "@botops/src/lib/bot-status";
import { copyText } from "@botops/src/lib/clipboard";
import { formatAge, secondsSince } from "@botops/src/lib/format";
import type { Impact } from "@botops/src/lib/impact";
import { describeImpact } from "@botops/src/lib/impact";
import { deriveLobbyPlayerState } from "@botops/src/lib/lobby-player";
import { useFeedStore } from "@botops/src/stores/feed";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import type {
  BotCommandName,
  LobbyPlayersAck,
} from "@botops/src/types/bot-command";
import type { BotState } from "@botops/src/types/bot-state";
import type { HostState } from "@botops/src/types/host-state";
import type { LobbyPlayer } from "@botops/src/types/lobby-player";
import type { Severity } from "@botops/src/types/severity";
import { cn } from "@heroui/react";
import {
  ArrowsClockwiseIcon,
  BroomIcon,
  CopyIcon,
  IdentificationCardIcon,
  ProhibitIcon,
  SwapIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";

const LOBBY_COLUMNS = "minmax(160px,1.2fr) 112px minmax(180px,1.4fr) 260px";

const LOBBY_TABLE_MIN_WIDTH_PX = 760;

const PRESSABLE =
  "cursor-pointer transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]";
const HEADER_BUTTON = cn(
  "flex h-[28px] items-center gap-1.5 rounded-[7px] border border-border bg-surface px-2.5 text-[11.5px]",
  PRESSABLE,
);
const HEADER_DANGER_BUTTON = cn(
  "flex h-[28px] items-center gap-1.5 rounded-[7px] border border-[color:color-mix(in_oklab,var(--danger)_40%,var(--border))] bg-surface px-2.5 text-[11.5px] text-danger",
  PRESSABLE,
);
const ROW_BUTTON = cn(
  "h-[25px] rounded-[6px] border border-border bg-surface px-2 text-[10.5px]",
  PRESSABLE,
);
const ROW_ICON_BUTTON = cn(
  "grid size-[25px] place-items-center rounded-[6px] border border-border bg-surface",
  PRESSABLE,
);
const ROW_DANGER_BUTTON = cn(
  "grid size-[25px] place-items-center rounded-[6px] border border-[color:color-mix(in_oklab,var(--danger)_45%,var(--border))] bg-[color:color-mix(in_oklab,var(--danger)_12%,var(--surface))] text-danger",
  PRESSABLE,
);
const TEMPLATE_BUTTON = cn(
  "flex max-w-[290px] flex-col items-start gap-[3px] rounded-[7px] border border-border bg-surface px-2.5 py-[7px] text-left",
  PRESSABLE,
);

// Without a snapshot there is no age to quote — "reconciled 0s ago" would read as the freshest
const lobbyCountNote = (ageSeconds: number | null) => {
  if (ageSeconds === null) return "reconciled time not reported";
  if (lobbyCountSeverity(ageSeconds) === "warn") return "count is stale";
  return `reconciled ${formatAge(ageSeconds)}`;
};

// Nothing counts what is left, so the confirm states the call's cost and claims nothing more
const BLOCK_BUDGET_IMPACT: Impact = {
  text: `Spends 1 of the ${ROBLOX_BLOCK_RATE_LIMIT} block-user calls a minute`,
  severity: "ok",
};

interface ActionButtonProps {
  children: ReactNode;
  className?: string;
  command: BotCommandName;
  title: string;
  action: string;
  onRun: () => void;
}

// aria-disabled rather than disabled: a denied control stays focusable and says why on click.
function ActionButton({
  action,
  children,
  className,
  command,
  onRun,
  title,
}: ActionButtonProps) {
  const { data: operator } = useOperator();
  const pushToast = useOverlaysStore((state) => state.pushToast);
  const denied = !canRun(operator?.role ?? "none", command);

  return (
    <button
      aria-disabled={denied}
      aria-label={action}
      className={cn(className, denied && "opacity-50")}
      data-btn
      onClick={() => {
        if (denied) {
          pushToast({
            tone: "warning",
            title: ADMIN_ONLY_TOOLTIP,
            body: adminOnlyToastBody(action),
          });
          return;
        }
        onRun();
      }}
      title={denied ? ADMIN_ONLY_TOOLTIP : title}
      type="button"
    >
      {children}
    </button>
  );
}

interface LobbyHeaderProps {
  bot: BotState;
  host: HostState;
}

function LobbyHeader({ bot, host }: LobbyHeaderProps) {
  const { isFetching, refetch } = useLobbyPlayers(bot.botId);
  const { mutate: runCommand } = useRunCommand();
  const openConfirm = useOverlaysStore((state) => state.openConfirm);
  const now = useFeedStore((state) => state.lastGoodAt);

  const clearLobby = () =>
    openConfirm({
      title: `Clear ${bot.name}'s lobby?`,
      sub: "Blocks every idle player immediately. Bots, active trades and fresh inventory requests are skipped.",
      cta: "Clear lobby",
      impacts: describeImpact(bot, host, now),
      onRun: () => runCommand({ name: "clearLobby", botId: bot.botId }),
    });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ActionButton
        action={`getLobbyPlayerStatuses on ${bot.name}`}
        className={cn(HEADER_BUTTON, "ml-auto")}
        command="getLobbyPlayerStatuses"
        onRun={() => refetch()}
        title="Read the lobby again from the bot"
      >
        <ArrowsClockwiseIcon
          className={cn(isFetching && "animate-bo-spin")}
          size={14}
        />
        getLobbyPlayerStatuses
      </ActionButton>

      <ActionButton
        action={`Clear lobby on ${bot.name}`}
        className={HEADER_DANGER_BUTTON}
        command="clearLobby"
        onRun={clearLobby}
        title="Block every idle player in this lobby"
      >
        <BroomIcon size={14} />
        Clear lobby
      </ActionButton>
    </div>
  );
}

interface LobbyStatProps {
  label: string;
  value: string | null;
  note: string;
  tone?: Severity;
}

function LobbyStat({ label, value, note, tone }: LobbyStatProps) {
  return (
    <section className="rounded-lg border border-border bg-overlay p-pane">
      <div className="text-[9.5px] font-semibold uppercase tracking-[0.08em] text-muted">
        {label}
      </div>
      <div className="mt-[5px] flex h-[27px] items-baseline">
        {value === null ? (
          <span className="text-[13px] font-semibold text-muted">
            {NOT_REPORTED}
          </span>
        ) : (
          <span
            className={cn(
              "text-[22px] font-bold tabular-nums",
              tone && SEVERITY_TEXT_CLASS[tone],
            )}
          >
            {value}
          </span>
        )}
      </div>
      <p className="mt-[3px] text-[10.5px] text-muted">{note}</p>
    </section>
  );
}

function PlayerRow({
  bot,
  currentTrade,
  player,
  blockedUserIds,
}: {
  bot: BotState;
  // The bot's live in-game swap, so exactly one row can read as trading right now
  currentTrade: LobbyPlayersAck["currentTrade"];
  player: LobbyPlayer;
  // Undefined when Roblox could not be read — not the same as nobody being blocked
  blockedUserIds: ReadonlySet<LobbyPlayer["userId"]> | undefined;
}) {
  const { mutate: runCommand } = useRunCommand();
  const pushToast = useOverlaysStore((state) => state.pushToast);
  const openConfirm = useOverlaysStore((state) => state.openConfirm);
  const { mutateAsync: blockUser } = useBlockUser(bot.botId);

  const playerState = deriveLobbyPlayerState(
    player,
    currentTrade,
    blockedUserIds,
  );
  const marker = LOBBY_PLAYER_STATE_MARKER[playerState];
  const profileUrl = robloxProfileUrl(player.userId);

  const copy = async (text: string, title: string, body: string) => {
    try {
      await copyText(text);
      pushToast({ tone: "success", title, body });
    } catch (error) {
      pushToast({
        tone: "warning",
        title: error instanceof Error ? error.message : "Nothing was copied",
        body: text,
        selectable: true,
      });
    }
  };

  // Sent straight to Roblox rather than through the gateway, so the operator sees what Roblox
  // actually answered instead of the bot service's report that it tried.
  const blockNow = () => {
    openConfirm({
      title: `Block ${player.username} now?`,
      sub: "Skips the 15s warning and the delayed queue — the block lands immediately.",
      cta: "Block now",
      impacts: [
        { text: "Removed from the lobby within seconds", severity: "warn" },
        BLOCK_BUDGET_IMPACT,
        { text: "Auto-unblocked after 30s by the scheduler", severity: "ok" },
      ],
      onRun: async () => {
        // runConfirm does not await this, so a rejection here would be silent — catch it and say so
        try {
          const result = await blockUser(player.userId);
          pushToast(
            result.ok
              ? {
                  tone: "success",
                  title: `Roblox blocked ${player.username}`,
                  body: "Roblox accepted the block",
                }
              : {
                  tone: "warning",
                  title: `Roblox refused the block (HTTP ${result.status})`,
                  body: result.message ?? "no reason given",
                  selectable: true,
                },
          );
        } catch (error) {
          pushToast({
            tone: "danger",
            title: "The block was never sent",
            body: error instanceof Error ? error.message : "Unknown error",
            selectable: true,
          });
        }
      },
    });
  };

  return (
    <DataTableRow columns={LOBBY_COLUMNS}>
      <div className="flex min-w-0 items-center gap-2">
        <span aria-hidden data-st={marker} />
        <div className="min-w-0">
          <div className="truncate font-semibold">{player.username}</div>
          <div className="truncate text-[10.5px] text-muted">
            {player.displayName}
          </div>
        </div>
      </div>

      <button
        className={cn(
          "flex items-center gap-[5px] justify-self-start font-mono text-[11px] text-muted tabular-nums",
          PRESSABLE,
        )}
        data-btn
        onClick={() =>
          copy(
            profileUrl,
            `Copied ${player.username}'s profile link`,
            profileUrl,
          )
        }
        title="Copy the profile link"
        type="button"
      >
        {player.userId}
        <span className="sr-only">Copy the profile link</span>
        <CopyIcon size={12} />
      </button>

      <span className={cn("truncate", STATUS_TEXT_CLASS[marker])}>
        {LOBBY_PLAYER_STATE_LABELS[playerState]}
      </span>

      <div className="flex justify-self-end gap-1">
        <ActionButton
          action={`Trade request to ${player.username}`}
          className={ROW_BUTTON}
          command="sendTradeRequest"
          onRun={() =>
            runCommand({
              name: "sendTradeRequest",
              botId: bot.botId,
              playerName: player.username,
            })
          }
          title="send_trade_request"
        >
          Trade
        </ActionButton>

        <ActionButton
          action={`Message ${player.username}`}
          className={ROW_BUTTON}
          command="sendUserMessage"
          onRun={() =>
            runCommand({
              name: "sendUserMessage",
              botId: bot.botId,
              playerName: player.username,
              messageType: OPERATOR_MESSAGE_TYPES.TRADE_REQUEST,
            })
          }
          title="send_user_message"
        >
          Message
        </ActionButton>

        <ActionButton
          action={`Decline ${player.username}'s trade`}
          className={ROW_BUTTON}
          command="declineTrade"
          onRun={() =>
            runCommand({
              name: "declineTrade",
              botId: bot.botId,
              targetUserId: player.userId,
            })
          }
          title="decline_trade"
        >
          Decline
        </ActionButton>

        <ActionButton
          action={`Re-sync ${player.username}'s inventory`}
          className={ROW_ICON_BUTTON}
          command="getUserInventory"
          onRun={() =>
            runCommand({
              name: "getUserInventory",
              // User.robloxUserId is a String column; the Lua reports the id as a number
              userId: String(player.userId),
            })
          }
          title="Force inventory re-sync"
        >
          <ArrowsClockwiseIcon size={12} />
        </ActionButton>

        <button
          aria-label={`Copy ${player.username} for the admin panel`}
          className={ROW_ICON_BUTTON}
          data-btn
          onClick={() =>
            copy(
              player.username,
              "Copied the username",
              "Paste it into the admin panel's user search — a record has no link of its own.",
            )
          }
          title="Copy the username for the admin panel"
          type="button"
        >
          <IdentificationCardIcon size={12} />
        </button>

        <ActionButton
          action={`Block ${player.username} now`}
          className={ROW_DANGER_BUTTON}
          command="blockUserImmediately"
          onRun={blockNow}
          title="Block immediately"
        >
          <ProhibitIcon size={12} />
        </ActionButton>
      </div>
    </DataTableRow>
  );
}

function CannedMessages({
  bot,
  recipient,
}: {
  bot: BotState;
  recipient: User["robloxUsername"];
}) {
  const { mutate: runCommand } = useRunCommand();

  return (
    <Panel meta={`Sending to ${recipient}`} title="Canned messages">
      <div className="p-pane">
        <p className="text-[11px] text-muted">
          Straight from MESSAGE_TEMPLATES — the bot applies its own
          anti-censorship variations before sending.
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {MESSAGE_TEMPLATE_ORDER.map((key) => (
            <ActionButton
              action={`Send ${key} to ${recipient}`}
              className={TEMPLATE_BUTTON}
              command="sendUserMessage"
              key={key}
              onRun={() =>
                runCommand({
                  name: "sendUserMessage",
                  botId: bot.botId,
                  playerName: recipient,
                  messageType: OPERATOR_MESSAGE_TYPES[key],
                })
              }
              title={OPERATOR_MESSAGE_TYPES[key]}
            >
              <span className="font-mono text-[9.5px] text-muted">{key}</span>
              {/* MISSING_ITEMS keeps a second %s: only a trade knows which items are short */}
              <span className="text-[11.5px]">
                {MESSAGE_TEMPLATES[key].replace("%s", recipient)}
              </span>
            </ActionButton>
          ))}
        </div>
      </div>
    </Panel>
  );
}

function LobbyBody({ bot }: { bot: BotState }) {
  const { data: lobby, isError } = useLobbyPlayers(bot.botId);
  const { data: blocklist, isError: blocklistFailed } = useBlocklist(bot.botId);
  const now = useFeedStore((state) => state.lastGoodAt);

  // Undefined, not empty, when Roblox could not be read — an unread list must not render every
  // player as idle, which is a wrong answer rather than a missing one
  const blockedUserIds =
    blocklist && !blocklistFailed ? new Set(blocklist.userIds) : undefined;

  if (isError) {
    return (
      <EmptyState
        message={`${bot.name} did not answer. Pick another bot, or run getLobbyPlayerStatuses again.`}
      />
    );
  }
  if (!lobby) return <EmptyState message="Reading the lobby…" />;

  const reconciledAt = bot.snapshot?.lobby?.reconciledAt ?? null;
  const countAge =
    reconciledAt === null ? null : secondsSince(reconciledAt, now);
  const countStale = lobbyCountSeverity(countAge) === "warn";
  // Both count the bot's own seat, so they compare directly — no off-by-one either way
  const lobbyFull = lobby.totalPlayers >= MM2_LOBBY_MAX_PLAYERS;
  const trade = lobby.currentTrade;
  // The ack's elapsedSeconds ages between the 10s polls; startedAt keeps the banner honest
  const tradeElapsed = trade ? secondsSince(trade.startedAt, now) : 0;
  const recipient =
    trade?.robloxUsername ??
    lobby.players.find((player) => !player.isBot)?.username;

  return (
    <>
      {trade && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-[color:color-mix(in_oklab,var(--success)_34%,var(--border))] bg-linear-to-r from-[color:color-mix(in_oklab,var(--success)_9%,var(--overlay))] to-overlay px-[13px] py-2.5">
          <SwapIcon className="text-success" size={16} />
          <span className="text-[12px] font-semibold">
            {bot.name} is mid-trade with {trade.robloxUsername} —{" "}
            <span
              className={cn(
                "tabular-nums",
                SEVERITY_TEXT_CLASS[tradeElapsedSeverity(tradeElapsed)],
              )}
            >
              {tradeElapsed}s
            </span>{" "}
            elapsed
          </span>
          <span className="text-[11px] text-muted">
            botTrade cancels itself past the randomised 30–120s cap
          </span>
        </div>
      )}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(148px,1fr))] gap-grid">
        <LobbyStat
          label="In lobby"
          note={
            lobbyFull
              ? `full — nobody else can join · ${lobbyCountNote(countAge)}`
              : lobbyCountNote(countAge)
          }
          tone={lobbyFull || countStale ? "warn" : undefined}
          value={`${lobby.totalPlayers}/${MM2_LOBBY_MAX_PLAYERS}`}
        />
        <LobbyStat
          label="Idle"
          note="eligible for a block"
          // More idle players than the per-minute block budget can clear is the amber case
          tone={
            lobby.idlePlayers > ROBLOX_BLOCK_RATE_LIMIT ? "warn" : undefined
          }
          value={String(lobby.idlePlayers)}
        />
        <LobbyStat
          label="Delayed blocks"
          note="15s warning sent"
          tone={lobby.delayedBlocks > 0 ? "warn" : undefined}
          value={String(lobby.delayedBlocks)}
        />
      </div>

      {lobby.players.length === 0 ? (
        <EmptyState message="Nobody is in this lobby right now." />
      ) : (
        <DataTable
          ariaLabel={`Players in ${bot.name}'s lobby`}
          minWidthPx={LOBBY_TABLE_MIN_WIDTH_PX}
        >
          <DataTableHeader columns={LOBBY_COLUMNS}>
            <span>Player</span>
            <span>Roblox id</span>
            <span>State</span>
            <span className="justify-self-end">In-game actions</span>
          </DataTableHeader>
          <DataTableBody>
            {lobby.players.map((player) => (
              <PlayerRow
                blockedUserIds={blockedUserIds}
                bot={bot}
                currentTrade={lobby.currentTrade}
                key={player.userId}
                player={player}
              />
            ))}
          </DataTableBody>
        </DataTable>
      )}

      {recipient && <CannedMessages bot={bot} recipient={recipient} />}
    </>
  );
}

export function LobbyPanel({ bot, host }: LobbyHeaderProps) {
  return (
    <div className="flex flex-col gap-3">
      <LobbyHeader bot={bot} host={host} />
      <LobbyBody bot={bot} />
    </div>
  );
}
