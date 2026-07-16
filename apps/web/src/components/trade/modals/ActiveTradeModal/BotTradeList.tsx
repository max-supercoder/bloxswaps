import { cn } from "@heroui/react";
import { useBotLobbyStore } from "@web/src/stores/botLobby";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { BotTradeRow } from "./BotTradeRow";
import type { DecoratedLeg, LegActionProps } from "./types";

type SortKey = "bot" | "value" | "items" | "players";
type SortDir = "asc" | "desc";

const SORT_DEFAULTS: Record<SortKey, SortDir> = {
  bot: "asc",
  value: "desc",
  items: "desc",
  players: "desc",
};

function SortIndicator({ active, dir }: { active: boolean; dir: SortDir }) {
  return (
    <svg
      aria-hidden="true"
      width="10"
      height="10"
      viewBox="0 0 10 10"
      fill="none"
      className={cn(
        "transition-opacity",
        active ? "text-white opacity-100" : "text-white/30 opacity-60",
      )}
    >
      <path
        d="M3 4l2-2 2 2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={!active || dir === "asc" ? 1 : 0.25}
      />
      <path
        d="M3 6l2 2 2-2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={!active || dir === "desc" ? 1 : 0.25}
      />
    </svg>
  );
}

export function BotTradeList({
  rows,
  sortable,
  ...legActionProps
}: {
  rows: DecoratedLeg[];
  sortable: boolean;
} & LegActionProps) {
  const t = useTranslations();
  const counts = useBotLobbyStore((state) => state.counts);
  // null keeps the default executionOrder order until a column is clicked.
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const handleSortClick = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir(SORT_DEFAULTS[key]);
    }
  };

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const numeric = (row: DecoratedLeg) => {
      if (sortKey === "value") return row.legValue;
      if (sortKey === "items") return row.itemCount;
      return counts[row.bot.id] ?? -1;
    };
    const factor = sortDir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) =>
      sortKey === "bot"
        ? factor * a.bot.name.localeCompare(b.bot.name)
        : factor * (numeric(a) - numeric(b)),
    );
  }, [rows, sortKey, sortDir, counts]);

  const headerButton = (key: SortKey, label: string) => (
    <button
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 text-[10px] font-semibold uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        sortKey === key ? "text-white" : "text-white/40 hover:text-white/70",
      )}
      type="button"
      onClick={() => handleSortClick(key)}
    >
      {label}
      <SortIndicator active={sortKey === key} dir={sortDir} />
    </button>
  );

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      {sortable && (
        <div className="hidden items-center gap-2 border-b border-border px-3 py-2 sm:flex">
          <div className="flex-1 ps-10">
            {headerButton("bot", t("PAGES.TRADE.JOIN_TRADE_LOBBY.COLUMNS.BOT"))}
          </div>
          <div className="flex w-[4.5rem] shrink-0 justify-end">
            {headerButton(
              "value",
              t("PAGES.TRADE.JOIN_TRADE_LOBBY.COLUMNS.VALUE"),
            )}
          </div>
          <div className="flex w-10 shrink-0 justify-end">
            {headerButton(
              "items",
              t("PAGES.TRADE.JOIN_TRADE_LOBBY.COLUMNS.ITEMS"),
            )}
          </div>
          <div className="flex w-14 shrink-0 justify-center">
            {headerButton(
              "players",
              t("PAGES.TRADE.JOIN_TRADE_LOBBY.COLUMNS.PLAYERS"),
            )}
          </div>
          <div className="w-40 shrink-0" />
        </div>
      )}
      <div className="divide-y divide-separator/60">
        {sortedRows.map((row) => (
          <BotTradeRow key={row.id} row={row} {...legActionProps} />
        ))}
      </div>
    </div>
  );
}
