import { BotTradeStatus } from "@bloxswaps/database";
import { cn } from "@heroui/react";
import { useBotLobbyStore } from "@web/src/stores/botLobby";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { BotTradeRow } from "./BotTradeRow";
import type { DecoratedLeg, LegActionProps } from "./types";

// Only value-carrying columns are sortable — "run my most valuable / most items first".
// Bot name is not a meaningful order (legs often share a bot), so it stays a plain label.
type SortKey = "value" | "items" | "players";
type SortDir = "asc" | "desc";

const SORT_DEFAULTS: Record<SortKey, SortDir> = {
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
    return [...rows].sort((a, b) => factor * (numeric(a) - numeric(b)));
  }, [rows, sortKey, sortDir, counts]);

  // Open the current-step row by default: the lowest-execution-order leg still in
  // progress (falls back to the lowest-order leg when the list is all terminal).
  const defaultExpandedId = useMemo(() => {
    const inProgress = rows.filter(
      (r) => r.status === BotTradeStatus.IN_PROGRESS,
    );
    const pool = inProgress.length > 0 ? inProgress : rows;
    if (pool.length === 0) return undefined;
    return pool.reduce((lowest, r) =>
      r.executionOrder < lowest.executionOrder ? r : lowest,
    ).id;
  }, [rows]);

  // Single-open accordion. Follow the current step as legs settle — but only when the
  // default actually changes, so a manual open/close survives an SSE refresh at the same step.
  const [expandedId, setExpandedId] = useState<DecoratedLeg["id"] | null>(
    defaultExpandedId ?? null,
  );
  useEffect(() => {
    setExpandedId(defaultExpandedId ?? null);
  }, [defaultExpandedId]);

  // If the open row leaves the list (it completed or was cancelled) without the step
  // advancing, fall back to the current step so the list never sits fully collapsed.
  useEffect(() => {
    setExpandedId((current) =>
      current !== null && !rows.some((row) => row.id === current)
        ? (defaultExpandedId ?? null)
        : current,
    );
  }, [rows, defaultExpandedId]);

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
        <div className="hidden items-center gap-3 border-b border-border px-3 py-2 sm:flex">
          <div className="w-8 shrink-0" />
          <span className="flex-1 text-[10px] font-semibold uppercase tracking-wider text-white/40">
            {t("PAGES.TRADE.JOIN_TRADE_LOBBY.COLUMNS.BOT")}
          </span>
          <div className="flex flex-1 justify-end">
            {headerButton(
              "value",
              t("PAGES.TRADE.JOIN_TRADE_LOBBY.COLUMNS.VALUE"),
            )}
          </div>
          <div className="flex flex-1 justify-end">
            {headerButton(
              "items",
              t("PAGES.TRADE.JOIN_TRADE_LOBBY.COLUMNS.ITEMS"),
            )}
          </div>
          <div className="flex flex-1 justify-end">
            {headerButton(
              "players",
              t("PAGES.TRADE.JOIN_TRADE_LOBBY.COLUMNS.PLAYERS"),
            )}
          </div>
          <div className="w-24 shrink-0" />
        </div>
      )}
      <div className="divide-y divide-separator/60">
        {sortedRows.map((row) => (
          <BotTradeRow
            key={row.id}
            isExpanded={row.id === expandedId}
            onToggle={() =>
              setExpandedId((current) => (current === row.id ? null : row.id))
            }
            row={row}
            {...legActionProps}
          />
        ))}
      </div>
    </div>
  );
}
