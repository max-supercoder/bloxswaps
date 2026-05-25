import { TradeRole } from "@bloxswaps/database";
import type {
  ItemDetailsResponseDto,
  TradeItemResponseDto,
} from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import { abbreviatePrice } from "@web/src/lib/utils";
import Decimal from "decimal.js";
import Image from "next/image";
import { useMemo } from "react";
import CoinIcon from "../../ui/icons/CoinIcon";
import {
  CHROMA_BORDER,
  CHROMA_COLOR,
  getRarityColor,
  getRarityGradient,
} from "../cards/utils/color";
import { formatNumber } from "./shared";

export type TradeItemWithMeta = TradeItemResponseDto &
  Pick<ItemDetailsResponseDto, "displayName" | "image" | "rarity" | "chroma">;

export function MiniItemCard({ item }: { item: TradeItemWithMeta }) {
  const rarityColor = item.chroma
    ? CHROMA_COLOR
    : getRarityColor(item.rarity ?? "COMMON");
  const rarityGradient = getRarityGradient(item.rarity ?? "COMMON");
  const value =
    item.tradeRole === TradeRole.USER
      ? Number(item.price.buyPrice) * item.quantity
      : Number(item.price.sellPrice) * item.quantity;
  const priceDisplay = useMemo(() => {
    const d = new Decimal(value);
    if (d.gte(1000)) return abbreviatePrice(value.toString());
    if (d.gte(1)) return d.toFixed(1);
    return d.toFixed(0);
  }, [value]);

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{
        background: rarityGradient,
        borderBottom: item.chroma ? "none" : `2px solid ${rarityColor}`,
      }}
    >
      {item.chroma && (
        <div
          className="absolute bottom-0 left-0 right-0 z-50 h-0.5"
          style={{ background: CHROMA_BORDER }}
        />
      )}

      {item.quantity > 1 && (
        <span className="absolute top-0.5 right-0.5 z-10 text-[9px] font-semibold text-white/80 bg-black/50 px-0.5 rounded">
          x{item.quantity}
        </span>
      )}

      <div className="flex flex-col h-full w-full p-1">
        <div className="flex items-center justify-center flex-1">
          <div className="relative w-11 h-11">
            {item.image ? (
              <Image
                alt={item.displayName}
                className="object-contain"
                height={88}
                sizes="44px"
                src={item.image}
                width={88}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-white/15">
                {item.displayName.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
        </div>

        <div className="mt-auto">
          <p className="text-[8px] font-medium text-white/80 line-clamp-1 leading-tight">
            {item.displayName}
          </p>
          <div className="flex items-center mt-px">
            <CoinIcon className="w-2.5 h-2.5" />
            <span className="text-[9px] font-medium text-white/60 ml-0.5">
              {priceDisplay}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ItemSection({
  items,
  label,
  count,
  totalValue,
  tradeRole,
  emptyLabel,
}: {
  items: TradeItemWithMeta[];
  label: string;
  count: number;
  totalValue: number;
  tradeRole: TradeRole;
  emptyLabel: string;
}) {
  const accentClass =
    tradeRole === TradeRole.USER ? "text-emerald-500" : "text-accent";

  return (
    <div className="rounded-lg border border-white/6 overflow-hidden">
      {/* Section header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/6 bg-white/2">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "text-[10px] font-semibold uppercase tracking-wider",
              accentClass,
            )}
          >
            {label}
          </span>
          <span className="text-[10px] text-white/50 bg-white/4 px-1.5 py-0.5 rounded">
            {count} {count === 1 ? "item" : "items"}
          </span>
        </div>
        <div className="flex items-center gap-1 text-[11px] text-white/60">
          <CoinIcon />
          <span>{formatNumber(totalValue)}</span>
        </div>
      </div>

      {/* Item grid */}
      {items.length > 0 ? (
        <div className="grid grid-cols-4 auto-rows-[6.5rem] gap-px bg-white/4">
          {items.map((item) => (
            <MiniItemCard key={item.id} item={item} />
          ))}
          {items.length % 4 !== 0 &&
            Array.from({ length: 4 - (items.length % 4) }).map((_, i) => (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: static filler elements with fixed order
                key={`filler-${tradeRole}-${items.length}-${i}`}
                className="h-full w-full bg-overlay border border-dashed border-white/6 flex items-center justify-center"
              >
                <svg
                  className="w-4 h-4 text-white/8"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                </svg>
              </div>
            ))}
        </div>
      ) : (
        <p className="py-4 text-center text-xs text-white/50 italic">
          {emptyLabel}
        </p>
      )}
    </div>
  );
}
