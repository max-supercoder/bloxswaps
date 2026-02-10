import type { BotTradeResponseDto } from "@bloxswaps/dto";
import { Avatar, Chip } from "@heroui/react";
import { ArrowCircleDownIcon, ArrowCircleUpIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import type { InventoryItem } from "@web/src/@types/api.responses";
import { getRarityColor } from "@web/src/components/trade/cards/utils/color";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { inventory } from "@web/src/lib/api/inventory";
import Image from "next/image";
import { useMemo } from "react";
import { getBotTradeStatusColor } from "./utils";

interface BotTradeDetailsProps {
  botTrades: BotTradeResponseDto[];
}

const EMPTY_ITEMS: InventoryItem[] = [];

function ItemRow({
  item,
  itemsMap,
}: {
  item: BotTradeResponseDto["items"][number];
  itemsMap: Map<string, InventoryItem>;
}) {
  const itemDetails = itemsMap.get(item.itemDetailsId);
  const price = item.tradeRole === "APP" ? item.price?.sellPrice : item.price?.buyPrice;

  return (
    <li className="flex items-center gap-2 py-1">
      <Image
        alt={itemDetails?.displayName || item.itemDetailsId}
        className="rounded shrink-0"
        height={32}
        src={itemDetails?.image || "/images/roblox-placeholder.png"}
        width={32}
      />
      <div className="flex flex-col flex-1 min-w-0">
        <span className="text-white text-xs truncate">
          {itemDetails?.displayName || item.itemDetailsId}
        </span>
        {itemDetails?.rarity && (
          <span className="text-[10px]" style={{ color: getRarityColor(itemDetails.rarity) }}>
            {itemDetails.rarity}
          </span>
        )}
      </div>
      <CoinIcon />
      <div className="text-right shrink-0 ">
        <span className="text-gray-400 text-xs">{price?.toString() || "-"}</span>
        <span className="text-gray-500 text-xs ml-1">x{item.quantity}</span>
      </div>
    </li>
  );
}

export function BotTradeDetails({ botTrades }: BotTradeDetailsProps) {
  const { data: items = EMPTY_ITEMS } = useQuery({
    queryKey: ["trade-details", "site-items"],
    queryFn: inventory.getItems,
    staleTime: 1000 * 60 * 5,
  });
  const itemsMap = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  return (
    <div className="space-y-3 p-4 bg-[#060607] rounded-lg">
      {botTrades
        .slice()
        .sort((a, b) => a.executionOrder - b.executionOrder)
        .map((botTrade, index) => {
          const userItems = (botTrade.items ?? []).filter((item) => item.tradeRole === "USER");
          const appItems = (botTrade.items ?? []).filter((item) => item.tradeRole === "APP");

          return (
            <div
              key={`${botTrade.bot.id}-${index}`}
              className="bg-[#0A0A0B] rounded-md p-3 border border-[#1A1A1D]/30"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <Avatar
                    alt={botTrade.bot.name}
                    className="w-8 h-8"
                    src={botTrade.bot.image || "/images/roblox-placeholder.png"}
                  />
                  <div>
                    <span className="text-white text-sm font-medium">{botTrade.bot.name}</span>
                    <span className="text-gray-500 text-xs ml-2">#{botTrade.executionOrder}</span>
                  </div>
                </div>
                <Chip color={getBotTradeStatusColor(botTrade.status)} size="sm" variant="flat">
                  {botTrade.status}
                </Chip>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-[#060607] rounded-md p-2">
                  <div className="text-xs text-red-400 mb-2 font-medium flex items-center">
                    <ArrowCircleUpIcon className="mr-1.5" size={14} />
                    User Gave
                  </div>
                  {userItems.length > 0 ? (
                    <ul className="space-y-1">
                      {userItems.map((item) => (
                        <ItemRow key={item.id} item={item} itemsMap={itemsMap} />
                      ))}
                    </ul>
                  ) : (
                    <span className="text-xs text-gray-500 italic">No items</span>
                  )}
                </div>

                <div className="bg-[#060607] rounded-md p-2">
                  <div className="text-xs text-green-400 mb-2 font-medium flex items-center">
                    <ArrowCircleDownIcon className="mr-1.5" size={14} />
                    User Received
                  </div>
                  {appItems.length > 0 ? (
                    <ul className="space-y-1">
                      {appItems.map((item) => (
                        <ItemRow key={item.id} item={item} itemsMap={itemsMap} />
                      ))}
                    </ul>
                  ) : (
                    <span className="text-xs text-gray-500 italic">No items</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
    </div>
  );
}
