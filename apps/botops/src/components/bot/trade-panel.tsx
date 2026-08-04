"use client";

import type { Bot } from "@bloxswaps/database";
import { BotTradeStatus } from "@bloxswaps/database";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { Panel } from "@botops/src/components/ui/panel";
import { StatusGlyph } from "@botops/src/components/ui/status-marker";
import { useLiveTrade } from "@botops/src/hooks/trade/useLiveTradeQuery";
import { formatAge, pluralize, secondsSince } from "@botops/src/lib/format";
import type { BotStatus } from "@botops/src/types/bot-status";
import type { LiveTradeItem, LiveTradeLeg } from "@botops/src/types/live-trade";
import { cn } from "@heroui/react";

// A leg's own status, not the bot's — the glyphs are borrowed, the meaning is the leg's
const LEG_MARKER: Record<BotTradeStatus, BotStatus> = {
  [BotTradeStatus.IN_PROGRESS]: "live",
  [BotTradeStatus.COMPLETED]: "idle",
  [BotTradeStatus.CANCELLED]: "down",
};

const LEG_LABEL: Record<BotTradeStatus, string> = {
  [BotTradeStatus.IN_PROGRESS]: "In progress",
  [BotTradeStatus.COMPLETED]: "Completed",
  [BotTradeStatus.CANCELLED]: "Cancelled",
};

function ItemRow({ item }: { item: LiveTradeItem }) {
  return (
    <div className="flex items-center gap-2.5 py-[5px]">
      {item.image ? (
        // biome-ignore lint/performance/noImgElement: a roblox cdn url, not a bundled asset
        <img
          alt=""
          className="size-7 shrink-0 rounded bg-black/20 object-contain"
          src={item.image}
        />
      ) : (
        <div className="size-7 shrink-0 rounded bg-black/20" />
      )}
      <span className="min-w-0 flex-1 truncate text-[12px]">{item.name}</span>
      <span className="shrink-0 text-[11.5px] text-muted">
        {item.unitPrice} ea
      </span>
      <span className="w-9 shrink-0 text-right font-semibold text-[12px]">
        ×{item.quantity}
      </span>
    </div>
  );
}

function ItemList({ items, empty }: { items: LiveTradeItem[]; empty: string }) {
  if (items.length === 0)
    return <p className="py-[5px] text-[11.5px] text-muted">{empty}</p>;

  return (
    <div className="divide-y divide-separator">
      {items.map((item) => (
        <ItemRow item={item} key={`${item.itemDetailsId}-${item.tradeRole}`} />
      ))}
    </div>
  );
}

function LegRow({ leg }: { leg: LiveTradeLeg }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 py-[6px]",
        leg.isThisBot && "font-semibold",
      )}
    >
      <StatusGlyph status={LEG_MARKER[leg.status]} />
      <span className="w-5 shrink-0 text-[11px] text-muted">
        #{leg.executionOrder}
      </span>
      <span className="min-w-0 flex-1 truncate text-[12px]">
        {leg.botName}
        {leg.isThisBot && <span className="text-muted"> · this bot</span>}
      </span>
      <span className="shrink-0 text-[11px] text-muted">
        {leg.isDeposit ? "deposit" : "withdraw"}
      </span>
      <span className="w-[74px] shrink-0 text-right text-[11.5px] text-muted">
        {LEG_LABEL[leg.status]}
      </span>
    </div>
  );
}

export function TradePanel({ botId, now }: { botId: Bot["id"]; now: number }) {
  const { data: trade, isPending, isError } = useLiveTrade(botId);

  if (isPending) return <EmptyState message="Reading the live trade…" />;
  if (isError)
    return <EmptyState message="Could not read this bot's live trade." />;
  if (!trade)
    return <EmptyState message="No leg in progress on this bot right now." />;

  const elapsed = secondsSince(trade.createdAt, now);

  return (
    <div className="flex flex-col gap-3">
      <Panel
        meta={`leg #${trade.executionOrder} · ${trade.isDeposit ? "deposit" : "withdraw"}`}
        title={`botTrade #${trade.botTradeId}`}
      >
        <div className="p-pane">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5 text-[12px]">
            <span className="font-semibold">
              {trade.robloxUsername}
              {trade.isAdmin && (
                <span className="ml-1.5 rounded bg-warning/15 px-1.5 py-px text-[10px] text-warning">
                  ADMIN
                </span>
              )}
            </span>
            <span className="text-muted">{trade.robloxUserId}</span>
            <span className="text-muted">opened {formatAge(elapsed)}</span>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[11.5px]">
            <span className="text-muted">
              User gives{" "}
              <span className="text-foreground">{trade.userItemsValue}</span>
            </span>
            <span className="text-muted">
              User gets{" "}
              <span className="text-foreground">{trade.appItemsValue}</span>
            </span>
            <span className="text-muted">
              Net <span className="text-foreground">{trade.netValue}</span>
            </span>
          </div>

          <p className="mt-2 text-[10.5px] text-muted">
            Values are the whole trade, not this leg — trade {trade.tradeId}
          </p>
        </div>
      </Panel>

      <Panel meta="this leg only" title="Items on this leg">
        <div className="p-pane">
          <div className="text-[11px] font-semibold text-muted">
            User hands over
          </div>
          <ItemList
            empty="Nothing from the user on this leg"
            items={trade.userItems}
          />

          <div className="my-3 h-px bg-separator" />

          <div className="text-[11px] font-semibold text-muted">
            Bot hands over
          </div>
          <ItemList
            empty="Nothing from the bot on this leg"
            items={trade.appItems}
          />
        </div>
      </Panel>

      <Panel
        meta={pluralize(trade.legs.length, "leg")}
        title="Every leg of this trade"
      >
        <div className="p-pane">
          <div className="divide-y divide-separator">
            {trade.legs.map((leg) => (
              <LegRow key={leg.botTradeId} leg={leg} />
            ))}
          </div>
        </div>
      </Panel>
    </div>
  );
}
