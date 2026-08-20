import { isDepositLeg } from "@bloxswaps/common";
import type { BotTradeResponseDto } from "@bloxswaps/dto";
import { Chip } from "@heroui/react";
import { ArrowCircleDownIcon, ArrowCircleUpIcon } from "@phosphor-icons/react";
import { getRarityColor } from "@web/src/components/trade/cards/utils/color";
import RobloxAvatar from "@web/src/components/ui/common/RobloxAvatar";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useSiteItemsMap } from "@web/src/hooks/inventory/useSiteItemsMap";
import type { SiteItemMeta } from "@web/src/lib/cache/site-items-store";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { getBotTradeStatusColor } from "./utils";

interface BotTradeDetailsProps {
  botTrades: BotTradeResponseDto[];
  highlightBotTradeId?: number | null;
}

function ItemRow({
  item,
  itemsMap,
}: {
  item: BotTradeResponseDto["items"][number];
  itemsMap: ReadonlyMap<string, SiteItemMeta>;
}) {
  const itemDetails = itemsMap.get(item.itemDetailsId);
  const price =
    item.tradeRole === "APP" ? item.price?.sellPrice : item.price?.buyPrice;
  const baseName = itemDetails?.displayName || item.itemDetailsId;
  const displayName = itemDetails?.chroma ? `Chroma ${baseName}` : baseName;

  return (
    <li className="flex items-center gap-2 py-1">
      <Image
        alt={displayName}
        className="rounded shrink-0"
        height={32}
        src={itemDetails?.image || "/images/roblox-placeholder.png"}
        width={32}
      />
      <div className="flex flex-col flex-1 min-w-0">
        <span className="text-white text-xs truncate">{displayName}</span>
        {itemDetails?.rarity && (
          <span
            className="text-[10px]"
            style={{ color: getRarityColor(itemDetails.rarity) }}
          >
            {itemDetails.rarity}
          </span>
        )}
      </div>
      <CoinIcon />
      <div className="text-right shrink-0 ">
        <span className="text-gray-400 text-xs">
          {price?.toString() || "-"}
        </span>
        <span className="text-gray-500 text-xs ml-1">x{item.quantity}</span>
      </div>
    </li>
  );
}

function BotTradeCard({
  botTrade,
  isHighlighted,
  itemsMap,
}: {
  botTrade: BotTradeResponseDto;
  isHighlighted: boolean;
  itemsMap: ReadonlyMap<string, SiteItemMeta>;
}) {
  const t = useTranslations("PROFILE.TRADE_HISTORY_TABLE");
  const tLobby = useTranslations("PAGES.TRADE.JOIN_TRADE_LOBBY");
  const tResult = useTranslations("PAGES.TRADE.TRADE_RESULT");
  const userItems = (botTrade.items ?? []).filter(
    (item) => item.tradeRole === "USER",
  );
  const appItems = (botTrade.items ?? []).filter(
    (item) => item.tradeRole === "APP",
  );

  return (
    <div
      className={`bg-overlay rounded-md p-3 border ${isHighlighted ? "border-blue-500 ring-2 ring-blue-500/30" : "border-border/30 opacity-60"}`}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <RobloxAvatar
            alt={botTrade.bot.name}
            className="w-8 h-8"
            src={botTrade.bot.image || "/images/roblox-placeholder.png"}
          />
          <div>
            <span className="text-white text-sm font-medium">
              {botTrade.bot.name}
            </span>
            <span className="text-gray-500 text-xs ml-2">
              #{botTrade.executionOrder}
            </span>
            <span className="ms-2 rounded bg-white/6 px-1.5 py-0.5 text-[10px] font-medium text-white/50">
              {tLobby(isDepositLeg(botTrade) ? "DEPOSIT_TAB" : "WITHDRAW_TAB")}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isHighlighted && (
            <span className="text-[10px] font-medium text-blue-400 bg-blue-500/10 border border-blue-500/30 rounded-full px-2 py-0.5">
              {t("BOT_TRADE.THIS_TRANSACTION")}
            </span>
          )}
          <Chip color={getBotTradeStatusColor(botTrade.status)} size="sm">
            {t(`STATUSES.${botTrade.status}`)}
          </Chip>
        </div>
      </div>

      {botTrade.cancelReason && (
        <p className="-mt-2 mb-3 text-end text-[10px] text-gray-500">
          {tResult(`CANCEL_REASONS.${botTrade.cancelReason}.TITLE`)}
        </p>
      )}

      <div className="flex flex-col gap-3">
        <div className="bg-background rounded-md p-2">
          <div className="text-xs text-red-400 mb-2 font-medium flex items-center">
            <ArrowCircleUpIcon className="mr-1.5" size={14} />
            {t("BOT_TRADE.USER_GAVE")}
          </div>
          {userItems.length > 0 ? (
            <ul className="space-y-1">
              {userItems.map((item) => (
                <ItemRow key={item.id} item={item} itemsMap={itemsMap} />
              ))}
            </ul>
          ) : (
            <span className="text-xs text-gray-500 italic">
              {t("BOT_TRADE.NO_ITEMS")}
            </span>
          )}
        </div>

        <div className="bg-background rounded-md p-2">
          <div className="text-xs text-green-400 mb-2 font-medium flex items-center">
            <ArrowCircleDownIcon className="mr-1.5" size={14} />
            {t("BOT_TRADE.USER_RECEIVED")}
          </div>
          {appItems.length > 0 ? (
            <ul className="space-y-1">
              {appItems.map((item) => (
                <ItemRow key={item.id} item={item} itemsMap={itemsMap} />
              ))}
            </ul>
          ) : (
            <span className="text-xs text-gray-500 italic">
              {t("BOT_TRADE.NO_ITEMS")}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function BotTradeDetails({
  botTrades,
  highlightBotTradeId,
}: BotTradeDetailsProps) {
  const t = useTranslations("PROFILE.TRADE_HISTORY_TABLE");
  const [showAll, setShowAll] = useState(false);
  const itemsMap = useSiteItemsMap();

  const sorted = botTrades
    .slice()
    .sort((a, b) => a.executionOrder - b.executionOrder);
  const hasHighlight = highlightBotTradeId != null;
  const highlightedTrade = hasHighlight
    ? sorted.find((bt) => bt.id === highlightBotTradeId)
    : null;
  const otherTrades = hasHighlight
    ? sorted.filter((bt) => bt.id !== highlightBotTradeId)
    : [];

  if (!hasHighlight) {
    return (
      <div className="space-y-3 p-4 bg-background rounded-lg">
        {sorted.map((botTrade) => (
          <BotTradeCard
            key={`${botTrade.bot.id}-${botTrade.executionOrder}`}
            botTrade={botTrade}
            isHighlighted={false}
            itemsMap={itemsMap}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3 p-4 bg-background rounded-lg">
      {highlightedTrade && (
        <BotTradeCard
          botTrade={highlightedTrade}
          isHighlighted
          itemsMap={itemsMap}
        />
      )}
      {otherTrades.length > 0 && (
        <button
          className="w-full text-xs text-gray-400 hover:text-white transition-colors py-1.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10"
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
        >
          {showAll
            ? t("BOT_TRADE.HIDE_OTHER_TRADES")
            : otherTrades.length > 1
              ? t("BOT_TRADE.SHOW_OTHER_TRADES_MANY", {
                  count: otherTrades.length,
                })
              : t("BOT_TRADE.SHOW_OTHER_TRADES_ONE", {
                  count: otherTrades.length,
                })}
        </button>
      )}
      {showAll &&
        otherTrades.map((botTrade) => (
          <BotTradeCard
            key={`${botTrade.bot.id}-${botTrade.executionOrder}`}
            botTrade={botTrade}
            isHighlighted={false}
            itemsMap={itemsMap}
          />
        ))}
    </div>
  );
}
