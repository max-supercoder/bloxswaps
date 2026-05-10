"use client";

import { TradeRole } from "@bloxswaps/database";
import type { ItemDetailsResponseDto } from "@bloxswaps/dto";
import { Button, cn } from "@heroui/react";
import {
  MinusIcon,
  PlusIcon,
  ProhibitIcon,
  WarningOctagonIcon,
} from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import HeartIcon from "@web/src/components/ui/icons/HeartIcon";
import { abbreviatePrice } from "@web/src/lib/utils";
import { useFavoritesStore } from "@web/src/stores/favorites";
import Decimal from "decimal.js";
import Image from "next/image";
import { useTranslations } from "next-intl";
import {
  type FocusEvent,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CHROMA_BORDER,
  CHROMA_COLOR,
  getRarityColor,
  getRarityGradient,
} from "./utils/color";

export type TradeCardState = "available" | "overstock" | "out-of-stock";

// Normalized view model the card consumes. Containers project DTOs into this
// shape so the card stays free of trade-side / DTO branching. Field types are
// derived from the item DTO so the card stays in sync with the API contract.
export interface TradeCardItem
  extends Pick<
    ItemDetailsResponseDto,
    "id" | "displayName" | "type" | "rarity" | "chroma" | "image"
  > {
  price: string;
  badgeQuantity: number;
  maxQuantity: number;
  state: TradeCardState;
}

interface GridItemCardProps {
  item: TradeCardItem;
  tradeRole: TradeRole;
  selectedQuantity?: number;
  disabled?: boolean;
  onAdd?: () => void;
  onRemove?: () => void;
  onSetQuantity?: (quantity: number) => void;
}

function GridItemQuantity({ quantity }: { quantity: number }) {
  const prevQuantityRef = useRef(quantity);
  const [flash, setFlash] = useState<"up" | "down" | false>(false);

  useEffect(() => {
    if (prevQuantityRef.current === quantity) return;
    setFlash(quantity > prevQuantityRef.current ? "up" : "down");
    prevQuantityRef.current = quantity;
    const timeout = setTimeout(() => setFlash(false), 600);
    return () => clearTimeout(timeout);
  }, [quantity]);

  return (
    <span
      className={cn(
        "absolute top-1 right-1 z-10 text-[10px] font-semibold px-1 rounded transition-all duration-300",
        flash === "up" && "bg-emerald-500/70 text-white scale-110",
        flash === "down" && "bg-red-500/70 text-white scale-110",
        !flash && "bg-black/40 text-white/80",
      )}
    >
      x{quantity}
    </span>
  );
}

type BlockedState = Exclude<TradeCardState, "available">;

function GridStateOverlay({ state }: { state: BlockedState }) {
  const t = useTranslations();
  const isOverstock = state === "overstock";
  const Icon = isOverstock ? WarningOctagonIcon : ProhibitIcon;
  return (
    <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center gap-1 animate-fade-in">
      <Icon
        className={cn(
          "h-4 w-4",
          isOverstock ? "text-yellow-500" : "text-red-400",
        )}
      />
      <div
        className={cn(
          "bg-white/12 px-2.5 py-0.5 rounded border flex items-center justify-center",
          isOverstock ? "border-yellow-500/40" : "border-red-400/40",
        )}
      >
        <span className="text-[9px] text-white/90 font-semibold tracking-wider uppercase leading-none">
          {t(
            isOverstock
              ? "PAGES.TRADE.COMMON.OVERSTOCK"
              : "PAGES.TRADE.COMMON.OUT_OF_STOCK",
          )}
        </span>
      </div>
    </div>
  );
}

function GridQuantityControls({
  quantity,
  maxQuantity,
  disabled,
  onIncrease,
  onDecrease,
  onValueChange,
}: {
  quantity: number;
  maxQuantity: number;
  disabled: boolean;
  onIncrease: () => void;
  onDecrease: () => void;
  onValueChange: (value: number) => void;
}) {
  function putCursorAtEnd(e: FocusEvent<HTMLInputElement>) {
    const length = e.target.value.length + 1;
    e.target.focus();
    e.target.setSelectionRange(length, length);
  }

  return (
    <div className="bg-overlay rounded-lg w-[90%] flex items-center h-7 border border-border">
      <Button
        isIconOnly
        className="h-full w-7 rounded-l-lg rounded-r-none flex items-center justify-center min-w-0 p-0 hover:bg-white/10 transition-colors"
        isDisabled={disabled}
        variant="tertiary"
        onPress={onDecrease}
      >
        <MinusIcon className="h-3 w-3" weight="bold" />
      </Button>
      <input
        className="z-10 h-full min-w-0 flex-1 bg-transparent text-center text-[16px] text-white outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        disabled={disabled}
        max={maxQuantity}
        min={0}
        type="number"
        value={quantity}
        onChange={(event) => {
          const nextValue = Number.parseInt(event.target.value, 10);
          onValueChange(Number.isFinite(nextValue) ? nextValue : 0);
        }}
        onFocusCapture={putCursorAtEnd}
      />
      <Button
        isIconOnly
        className="h-full w-7 rounded-l-none rounded-r-lg flex items-center justify-center min-w-0 p-0 hover:bg-white/10 transition-colors"
        isDisabled={disabled}
        variant="tertiary"
        onPress={onIncrease}
      >
        <PlusIcon className="h-3 w-3" weight="bold" />
      </Button>
    </div>
  );
}

function GridItemDetails({
  type,
  name,
  price,
  rarityColor,
}: {
  type: string;
  name: string;
  price: string;
  rarityColor: string;
}) {
  const displayPrice = useMemo(() => {
    const decimalPrice = new Decimal(price);
    if (decimalPrice.gte(1000)) return abbreviatePrice(price);
    if (decimalPrice.gte(1)) return decimalPrice.toFixed(1);
    return decimalPrice.toFixed(0);
  }, [price]);

  return (
    <div className="flex flex-col justify-start w-full shrink-0">
      <p
        className="text-[10px] font-semibold truncate uppercase tracking-wide"
        style={{ color: rarityColor }}
      >
        {type}
      </p>
      <p className="text-[11px] font-semibold text-white/90 line-clamp-1 my-0">
        {name}
      </p>
      <div className="flex items-center mt-0.5">
        <CoinIcon className="w-3 h-3" />
        <span className="text-[11px] font-medium text-white/70 ml-0.5">
          {displayPrice}
        </span>
      </div>
    </div>
  );
}

const GridItemCard = ({
  item,
  tradeRole,
  selectedQuantity,
  disabled = false,
  onAdd,
  onRemove,
  onSetQuantity,
}: GridItemCardProps) => {
  const rarityColor = useMemo(
    () => (item.chroma ? CHROMA_COLOR : getRarityColor(item.rarity)),
    [item.rarity, item.chroma],
  );
  const rarityGradient = useMemo(
    () => getRarityGradient(item.rarity),
    [item.rarity],
  );

  const favSide = tradeRole === TradeRole.APP ? "receive" : "send";
  const toggleFavorite = useFavoritesStore((state) => state.toggleFavorite);
  const isFavorited = useFavoritesStore((state) =>
    state.favorites[favSide].includes(item.id),
  );

  const handleFavoriteClick = useCallback(
    (e: React.MouseEvent | React.PointerEvent) => {
      e.stopPropagation();
      e.preventDefault();
      toggleFavorite(favSide, item.id);
    },
    [favSide, item.id, toggleFavorite],
  );

  const isInCart = selectedQuantity !== undefined;
  const isBlocked = item.state !== "available";
  const isInteractive = !disabled && !isBlocked;

  const handleClick = useCallback(() => {
    if (!isInteractive) return;
    if (isInCart) return onSetQuantity?.((selectedQuantity ?? 0) + 1);
    onAdd?.();
  }, [isInteractive, isInCart, selectedQuantity, onAdd, onSetQuantity]);

  const handleDecrease = useCallback(() => {
    if (!isInteractive || !isInCart) return;
    const next = (selectedQuantity ?? 0) - 1;
    if (next <= 0) return onRemove?.();
    onSetQuantity?.(next);
  }, [isInteractive, isInCart, selectedQuantity, onRemove, onSetQuantity]);

  const handleIncrease = useCallback(() => {
    if (!isInteractive || !isInCart) return;
    onSetQuantity?.((selectedQuantity ?? 0) + 1);
  }, [isInteractive, isInCart, selectedQuantity, onSetQuantity]);

  const handleSetValue = useCallback(
    (value: number) => {
      if (!isInteractive) return;
      onSetQuantity?.(value);
    },
    [isInteractive, onSetQuantity],
  );

  return (
    <div
      className={cn(
        "relative h-full w-full select-none",
        isInteractive ? "cursor-pointer" : "cursor-not-allowed opacity-70",
      )}
    >
      <div
        className="h-full w-full flex flex-col relative overflow-hidden"
        style={{
          background: rarityGradient,
          borderBottom: item.chroma ? "none" : `2px solid ${rarityColor}`,
        }}
      >
        {item.chroma && (
          <div
            className="absolute bottom-0 left-0 right-0 h-0.5 z-10"
            style={{ background: CHROMA_BORDER }}
          />
        )}

        {item.badgeQuantity > 0 && (
          <GridItemQuantity quantity={item.badgeQuantity} />
        )}

        <button
          type="button"
          aria-label={
            isFavorited ? "Remove from favorites" : "Add to favorites"
          }
          className="absolute top-1 left-1 z-10 p-2 -m-1.5 cursor-pointer transition-transform duration-150 active:scale-150"
          onClick={handleFavoriteClick}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          <HeartIcon
            filled={isFavorited}
            size={12}
            className={
              isFavorited ? "text-accent" : "text-white/20 hover:text-white/40"
            }
          />
        </button>

        <button
          className={cn(
            "h-full w-full text-start relative overflow-hidden",
            isInteractive ? "cursor-pointer" : "cursor-not-allowed opacity-70",
          )}
          type="button"
          disabled={!isInteractive}
          onClick={handleClick}
          onDoubleClick={(e) => {
            e.preventDefault();
            toggleFavorite(favSide, item.id);
          }}
        >
          <div className="absolute inset-x-5 top-5 bottom-13">
            <Image
              alt={item.displayName}
              className="object-contain"
              fill
              quality={70}
              sizes="(max-width: 768px) 25vw, (max-width: 1280px) 16vw, 12vw"
              src={item.image || fallbackImage}
            />
          </div>

          <div className="absolute inset-x-0 bottom-0 px-1.5 pb-1 pt-3 bg-linear-to-t from-black/75 via-black/40 to-transparent">
            <GridItemDetails
              name={item.displayName}
              price={item.price}
              rarityColor={rarityColor}
              type={item.type}
            />
          </div>
        </button>

        {isBlocked && <GridStateOverlay state={item.state as BlockedState} />}

        {isInCart && !isBlocked && (
          <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center p-1 animate-fade-scale-in">
            <GridQuantityControls
              disabled={disabled}
              maxQuantity={item.maxQuantity}
              quantity={selectedQuantity ?? 0}
              onDecrease={handleDecrease}
              onIncrease={handleIncrease}
              onValueChange={handleSetValue}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default memo(GridItemCard);
