"use client";

import type { UserInventory } from "@bloxswaps/database";
import type { ValueSheetItemResponseDto } from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import {
  CHROMA_BORDER,
  CHROMA_COLOR,
  getRarityColor,
} from "@web/src/components/trade/cards/utils/color";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { abbreviateCount, abbreviatePrice } from "@web/src/lib/utils";
import Image from "next/image";
import { memo } from "react";

export type OwnedQuantities = Map<
  ValueSheetItemResponseDto["id"],
  NonNullable<TileItem["quantity"]>
>;

export type TileItem = Pick<
  ValueSheetItemResponseDto,
  "id" | "image" | "displayName" | "chroma" | "rarity" | "currentPrices"
> & {
  holderCount?: ValueSheetItemResponseDto["holderCount"];
  quantity?: UserInventory["quantity"];
};

/** Phones space tiles out as separate rounded cards; sm+ collapses them into a flush mosaic. */
export const TILE_FRAME = "overflow-hidden rounded-2xl sm:rounded-none";

const ItemTile = memo(function ItemTile({
  item,
  onSelect,
}: {
  item: TileItem;
  onSelect?: () => void;
}) {
  const rarityColor = item.chroma ? CHROMA_COLOR : getRarityColor(item.rarity);
  const displayName = item.chroma
    ? `Chroma ${item.displayName}`
    : item.displayName;

  return (
    <button
      className={cn(
        "relative aspect-square w-full overflow-hidden bg-overlay text-start transition-[filter] cursor-pointer",
        onSelect && "hover:brightness-125",
      )}
      disabled={!onSelect}
      style={{
        backgroundImage: `radial-gradient(64% 81% at 50% 100%, ${rarityColor}cc 0%, transparent 100%)`,
      }}
      type="button"
      onClick={onSelect}
    >
      <div className="absolute inset-x-[13.5%] top-[1.5%] aspect-square">
        <Image
          fill
          unoptimized
          alt={displayName}
          className="object-contain"
          quality={70}
          sizes="(max-width: 640px) 40vw, (max-width: 1024px) 16vw, 10vw"
          src={item.image || fallbackImage}
        />
      </div>

      <span
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-b from-background/0 via-60% via-background/90 to-background/95"
      />

      {item.quantity && item.quantity > 1 ? (
        <span className="absolute end-2 top-2 rounded-full border border-muted/15 bg-background/20 px-2 py-[3px] text-[11px] font-medium leading-[13px] text-white">
          x{item.quantity}
        </span>
      ) : null}

      <div className="absolute inset-x-0 bottom-3 flex flex-col gap-[3px] px-2.5">
        <p className="truncate text-xs font-medium leading-[14px] text-white">
          {displayName}
        </p>
        <div className="flex items-center justify-between gap-1">
          <span className="flex min-w-0 items-center gap-1">
            <CoinIcon className="h-3 w-3 shrink-0" />
            <span className="truncate text-xs font-medium leading-[14px] tabular-nums text-white">
              {abbreviatePrice(
                item.currentPrices?.marketPrice?.toString() ?? "0",
              )}
            </span>
          </span>
          {item.holderCount === undefined ? null : (
            <span className="flex shrink-0 items-center gap-1 text-[11px] font-medium leading-[13px] tabular-nums text-muted/45">
              <OwnerStackGlyph />
              {abbreviateCount(item.holderCount)}
            </span>
          )}
        </div>
      </div>

      <span
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-0.5"
        style={{ background: item.chroma ? CHROMA_BORDER : `${rarityColor}bf` }}
      />
    </button>
  );
});

export default ItemTile;

/** Mobile browses a snapping shelf of tiles; sm+ collapses it into the flush grid. */
export function ItemShelf<T extends TileItem>({
  items,
  ownedQuantities,
  onSelectItem,
}: {
  items: T[];
  ownedQuantities: OwnedQuantities;
  onSelectItem: (item: T) => void;
}) {
  return (
    <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain scrollbar-none sm:grid sm:grid-cols-5 sm:gap-px sm:overflow-hidden sm:rounded-[20px] lg:grid-cols-10">
      {items.map((item) => (
        <div
          key={item.id}
          className={cn("w-[38%] shrink-0 snap-start sm:w-auto", TILE_FRAME)}
        >
          <ItemTile
            item={{ ...item, quantity: ownedQuantities.get(item.id) }}
            onSelect={() => onSelectItem(item)}
          />
        </div>
      ))}
    </div>
  );
}

function OwnerStackGlyph() {
  return (
    <svg
      className="text-muted/55"
      fill="currentColor"
      height="10"
      role="presentation"
      viewBox="0 0 17 10"
      width="17"
    >
      <circle cx="5" cy="5" r="5" />
      <circle cx="12" cy="5" r="5" />
    </svg>
  );
}
