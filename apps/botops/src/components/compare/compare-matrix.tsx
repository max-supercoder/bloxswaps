"use client";

import {
  ACCOUNT_LIST_LIMIT,
  EMULATOR_REBOOT_ON_ATTEMPT,
} from "@bloxswaps/common";
import { DataTable, DataTableRow } from "@botops/src/components/ui/data-table";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { StatusMarker } from "@botops/src/components/ui/status-marker";
import { ROUTES } from "@botops/src/constants/nav";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import {
  botsNeedingAttention,
  deriveBotStatus,
} from "@botops/src/lib/bot-status";
import {
  formatAge,
  formatHostPort,
  formatTimeLeft,
  pluralize,
  secondsSince,
  secondsUntil,
} from "@botops/src/lib/format";
import { useFeedStore } from "@botops/src/stores/feed";
import { useSelectionStore } from "@botops/src/stores/selection";
import type { BotState } from "@botops/src/types/bot-state";
import { ArrowLeftIcon } from "@phosphor-icons/react";
import Link from "next/link";
import type { ReactNode } from "react";

// Past four the cells drop under their 140px minimum and the matrix stops being readable
const MAX_COLUMNS = 4;

// With nothing selected the design compares the three worst bots needing a human
const FALLBACK_COLUMNS = 3;

const LABEL_COLUMN_PX = 170;
const MIN_CELL_PX = 140;

// The console-wide phrase for a value nothing writes, same as the host cards. Kept apart from "—",
// which this table uses for a real nothing — a bot that has not tried to reconnect.
const NOT_REPORTED = "Not reported";

// A null state takes the expiry with it: "no expiry set" is only a reading when the state is one
const cookieDetail = (bot: BotState, now: number) => {
  if (bot.cookie.state === null) return "state not reported";
  if (bot.cookie.state === "rejected") return "401";
  if (bot.cookie.expiresAt === null) return "no expiry set";
  return formatTimeLeft(secondsUntil(bot.cookie.expiresAt, now));
};

interface CompareRow {
  label: string;
  // `now` is the frozen feed clock — every age and expiry on screen is measured against it
  render: (bot: BotState, now: number) => ReactNode;
}

const ROWS: CompareRow[] = [
  { label: "Bot", render: (bot) => bot.name },
  {
    label: "Status",
    render: (bot) => <StatusMarker status={deriveBotStatus(bot)} />,
  },
  { label: "Host", render: (bot) => formatHostPort(bot.host, bot.adbPort) },
  {
    label: "Heartbeat",
    // The socket is known from bots:live; its age is not — the pong handler stamps no time
    render: (bot, now) => {
      if (!bot.ws.open) return "closed";
      if (bot.ws.lastPongAt === null) return NOT_REPORTED;
      return `${secondsSince(bot.ws.lastPongAt, now)}s`;
    },
  },
  {
    label: "Reconnect attempt",
    render: (bot) => {
      if (bot.recovery === null) return NOT_REPORTED;
      if (bot.recovery.attempt === 0) return "—";
      return `${bot.recovery.attempt} / ${EMULATOR_REBOOT_ON_ATTEMPT}`;
    },
  },
  {
    label: "Lobby",
    // A missing key means the lobby is gone, not that we failed to read it — the bot counts itself,
    // so any live lobby is at least 1 and a 0 can only come from a key that is still alive.
    render: (bot) =>
      bot.lobby === null ? "no lobby" : pluralize(bot.lobby.count, "player"),
  },
  {
    label: "Cookies in rotation",
    render: (bot, now) =>
      `${bot.cookie.inRotation} · ${cookieDetail(bot, now)}`,
  },
  {
    label: "Blocklist",
    render: (bot) =>
      bot.lists === null
        ? NOT_REPORTED
        : `${bot.lists.blocklist} / ${ACCOUNT_LIST_LIMIT}`,
  },
  {
    label: "Friends",
    render: (bot) =>
      bot.lists === null
        ? NOT_REPORTED
        : `${bot.lists.friends} / ${ACCOUNT_LIST_LIMIT}`,
  },
  {
    label: "Inventory sync age",
    render: (bot, now) =>
      bot.inventorySyncedAt === null
        ? NOT_REPORTED
        : formatAge(secondsSince(bot.inventorySyncedAt, now)),
  },
  // The bot snapshot is a point in time and carries no history, so these two have nothing to read
  { label: "7d availability", render: () => NOT_REPORTED },
  { label: "Legs today", render: () => NOT_REPORTED },
];

export function CompareMatrix() {
  const { data, isPending } = useFleet();
  const now = useFeedStore((state) => state.lastGoodAt);
  const selectedBotIds = useSelectionStore((state) => state.selectedBotIds);

  const bots = data?.bots ?? [];
  const selected = bots.filter((bot) => selectedBotIds.has(bot.botId));
  const picks = (
    selected.length > 0
      ? selected
      : botsNeedingAttention(bots).slice(0, FALLBACK_COLUMNS)
  ).slice(0, MAX_COLUMNS);

  if (isPending) return <EmptyState message="Loading the fleet…" />;
  if (!data)
    return (
      <EmptyState message="We could not load the fleet. Reload the page to try again." />
    );
  if (picks.length === 0)
    return (
      <EmptyState message="No bots to compare — pick rows in the fleet table." />
    );

  const columns = `${LABEL_COLUMN_PX}px repeat(${picks.length}, minmax(${MIN_CELL_PX}px, 1fr))`;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <Link
          className="flex h-7 items-center gap-1.5 rounded-[7px] border border-border bg-surface px-2.5 text-[11.5px] text-muted transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]"
          data-btn
          href={ROUTES.fleet}
        >
          <ArrowLeftIcon size={13} />
          Fleet
        </Link>
        <p className="text-[11px] text-muted">
          {pluralize(picks.length, "bot")} side by side — pick rows in the fleet
          table to change the set
        </p>
      </div>

      <DataTable
        ariaLabel="Bots side by side"
        minWidthPx={LABEL_COLUMN_PX + picks.length * MIN_CELL_PX}
      >
        {ROWS.map((row) => (
          <DataTableRow columns={columns} key={row.label}>
            <span className="truncate font-semibold text-[10px] text-muted uppercase tracking-[0.06em]">
              {row.label}
            </span>
            {picks.map((bot) => (
              <span className="min-w-0 truncate tabular-nums" key={bot.botId}>
                {row.render(bot, now)}
              </span>
            ))}
          </DataTableRow>
        ))}
      </DataTable>

      <p className="max-w-[76ch] text-[11px] text-muted">
        Not reported means nothing on the platform writes that value yet — it is
        neither a zero nor a reading we lost. The snapshot also holds no
        history, which is why 7d availability and legs today have nothing to
        read.
      </p>
    </div>
  );
}
