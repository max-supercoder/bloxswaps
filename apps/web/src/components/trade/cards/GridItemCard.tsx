"use client";
import type {
  InventoryItemDetailsResponseDto,
  ItemDetailsQuantityResponseDto,
  ItemDetailsResponseDto,
} from "@bloxswaps/dto";
import { Button } from "@heroui/react";
import {
  MinusIcon,
  PlusIcon,
  ProhibitIcon,
  WarningOctagonIcon,
} from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";

// Accepts the wider union since this card renders for both sides and also for
// the homepage MostTradedSection (plain ItemDetailsResponseDto).
type DisplayItem =
  | ItemDetailsQuantityResponseDto
  | InventoryItemDetailsResponseDto
  | ItemDetailsResponseDto;

import HeartIcon from "@web/src/components/ui/icons/HeartIcon";
import { abbreviatePrice } from "@web/src/lib/utils";
import { useCartStore } from "@web/src/stores/cart";
import { useFavoritesStore } from "@web/src/stores/favorites";
import { useTradeStore } from "@web/src/stores/trade";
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

// ===== Component Parts =====

function GridItemQuantity({ quantity }: { quantity: number }) {
  const prevQuantityRef = useRef(quantity);
  const [flash, setFlash] = useState<"up" | "down" | false>(false);

  useEffect(() => {
    if (prevQuantityRef.current !== quantity) {
      setFlash(quantity > prevQuantityRef.current ? "up" : "down");
      prevQuantityRef.current = quantity;
      const timeout = setTimeout(() => setFlash(false), 600);
      return () => clearTimeout(timeout);
    }
  }, [quantity]);

  return (
    <span
      className={`absolute top-1 right-1 z-10 text-[10px] font-semibold px-1 rounded transition-all duration-300 ${
        flash === "up"
          ? "bg-emerald-500/70 text-white scale-110"
          : flash === "down"
            ? "bg-red-500/70 text-white scale-110"
            : "bg-black/40 text-white/80"
      }`}
    >
      x{quantity}
    </span>
  );
}

function GridInCartOverlay({
  isChroma,
  rarityColor,
}: {
  isChroma: boolean;
  rarityColor: string;
}) {
  const t = useTranslations();
  return (
    <div className="absolute inset-0 bg-black/60 flex items-center justify-center animate-fade-in">
      <div
        className="bg-white/12 px-2.5 py-1 rounded border-l-2"
        style={{
          borderColor: isChroma ? CHROMA_COLOR : rarityColor,
        }}
      >
        <span className="text-[10px] font-semibold text-white uppercase tracking-wider">
          {t("PAGES.TRADE.COMMON.IN_CART")}
        </span>
      </div>
    </div>
  );
}

function GridOverstockOverlay() {
  const t = useTranslations();
  return (
    <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center gap-1 animate-fade-in">
      <WarningOctagonIcon className="h-4 w-4 text-yellow-500" />
      <div className="bg-white/12 px-2.5 py-0.5 rounded border border-yellow-500/40 flex items-center justify-center">
        <span className="text-[9px] text-white/90 font-semibold tracking-wider uppercase leading-none">
          {t("PAGES.TRADE.COMMON.OVERSTOCK")}
        </span>
      </div>
    </div>
  );
}

function GridOutOfStockOverlay() {
  const t = useTranslations();
  return (
    <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center gap-1 animate-fade-in">
      <ProhibitIcon className="h-4 w-4 text-red-400" />
      <div className="bg-white/12 px-2.5 py-0.5 rounded border border-red-400/40 flex items-center justify-center">
        <span className="text-[9px] text-white/90 font-semibold tracking-wider uppercase leading-none">
          {t("PAGES.TRADE.COMMON.OUT_OF_STOCK")}
        </span>
      </div>
    </div>
  );
}

function GridQuantityControls({
  quantity,
  maxQuantity,
  onIncrease,
  onDecrease,
  onValueChange,
  disabled = false,
}: {
  quantity: number;
  maxQuantity: number;
  onIncrease: () => void;
  onDecrease: () => void;
  onValueChange: (value: number) => void;
  disabled?: boolean;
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
    if (decimalPrice.gte(1000)) {
      return abbreviatePrice(price);
    } else if (decimalPrice.gte(1)) {
      return decimalPrice.toFixed(1);
    } else {
      return decimalPrice.toFixed(0);
    }
  }, [price]);

  return (
    <div className="flex flex-col justify-start w-full shrink-0">
      {/* Type at top */}
      <p
        className="text-[10px] font-semibold truncate uppercase tracking-wide"
        style={{ color: rarityColor }}
      >
        {type}
      </p>

      {/* Name with line clamp */}
      <p className="text-[11px] font-semibold text-white/90 line-clamp-1 my-0">
        {name}
      </p>

      {/* Price below name */}
      <div className="flex items-center mt-0.5">
        <CoinIcon className="w-3 h-3" />
        <span className="text-[11px] font-medium text-white/70 ml-0.5">
          {displayPrice}
        </span>
      </div>
    </div>
  );
}

// ===== Main Component =====

const GridItemCard = ({
  item,
  isRight,
  quantity,
  isInCart = false,
  onClick,
  disabled = false,
  isOverstock = false,
  isOutOfStock = false,
}: {
  item: DisplayItem;
  isRight: boolean;
  quantity: number;
  isInCart?: boolean;
  onClick?: (item: DisplayItem) => void;
  disabled?: boolean;
  isOverstock?: boolean;
  isOutOfStock?: boolean;
}) => {
  const rarityColor = useMemo(
    () => (item.chroma ? CHROMA_COLOR : getRarityColor(item.rarity)),
    [item.rarity, item.chroma],
  );

  const rarityGradient = useMemo(
    () => getRarityGradient(item.rarity),
    [item.rarity],
  );

  const itemPrice = isRight
    ? item.currentPrices?.sellPrice?.toString() || "0"
    : item.currentPrices?.buyPrice?.toString() || "0";

  const {
    selectedReceiveItems,
    selectedSendItems,
    removeItemFromSelectedSendItems,
    removeItemFromSelectedReceiveItems,
    setItemQuantity,
    addSendItem,
    addReceiveItem,
  } = useCartStore();

  const { activeTrade } = useTradeStore();
  const hasActiveTrade = !!activeTrade;

  const favSide = isRight ? "receive" : "send";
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

  const selectedItem = useMemo(() => {
    const selectedItems = isRight ? selectedReceiveItems : selectedSendItems;
    return selectedItems.find((itm) => itm.id === item.id);
  }, [isRight, item.id, selectedReceiveItems, selectedSendItems]);

  const itemAppQuantity =
    "appAvailableQuantity" in item ? item.appAvailableQuantity : undefined;
  const itemUserQuantity =
    "userQuantity" in item ? item.userQuantity : undefined;

  const isSelected = !!selectedItem;
  const selectedMaxQuantity = useMemo(() => {
    if (selectedItem?.maxQuantity) return selectedItem.maxQuantity;
    return (isRight ? itemAppQuantity : itemUserQuantity) ?? 0;
  }, [isRight, itemAppQuantity, itemUserQuantity, selectedItem?.maxQuantity]);

  const handleReduceQty = useCallback(() => {
    if (hasActiveTrade) return;
    if (!selectedItem) return;

    setItemQuantity(
      isRight ? "receive" : "send",
      item,
      selectedItem.selectedQuantity - 1,
    );
  }, [isRight, item, selectedItem, setItemQuantity, hasActiveTrade]);

  const handleIncreaseQty = useCallback(() => {
    if (hasActiveTrade) return;
    if (!selectedItem) return;

    setItemQuantity(
      isRight ? "receive" : "send",
      item,
      selectedItem.selectedQuantity + 1,
    );
  }, [isRight, item, selectedItem, setItemQuantity, hasActiveTrade]);

  const handleSetQty = useCallback(
    (value: number) => {
      if (hasActiveTrade) return;
      setItemQuantity(isRight ? "receive" : "send", item, value);
    },
    [hasActiveTrade, isRight, item, setItemQuantity],
  );

  const handleClick = useCallback(() => {
    if (hasActiveTrade || disabled || isOverstock || isOutOfStock) return;

    if (onClick) {
      onClick(item);
      return;
    }

    if (isSelected) return handleIncreaseQty();

    if (isRight && !isInCart) {
      if ("appAvailableQuantity" in item && "userAvailableQuantity" in item) {
        addReceiveItem(item);
      }
    } else if (!isRight && !isInCart) {
      if ("userQuantity" in item) addSendItem(item);
    }

    if (isRight && isInCart) {
      removeItemFromSelectedReceiveItems(item);
    } else if (!isRight && isInCart) {
      removeItemFromSelectedSendItems(item);
    }
  }, [
    onClick,
    isRight,
    isInCart,
    isSelected,
    handleIncreaseQty,
    addReceiveItem,
    item,
    addSendItem,
    removeItemFromSelectedReceiveItems,
    removeItemFromSelectedSendItems,
    hasActiveTrade,
    disabled,
    isOverstock,
    isOutOfStock,
  ]);

  return (
    <div
      className={`relative h-full w-full select-none ${
        disabled || isOverstock || isOutOfStock
          ? "cursor-not-allowed opacity-70"
          : "cursor-pointer"
      }`}
    >
      <div
        className="h-full w-full flex flex-col relative overflow-hidden"
        style={{
          background: rarityGradient,
          borderBottom: item.chroma ? "none" : `2px solid ${rarityColor}`,
        }}
      >
        {/* Rainbow static border for chroma items */}
        {item.chroma && (
          <div
            className="absolute bottom-0 left-0 right-0 h-0.5 z-10"
            style={{ background: CHROMA_BORDER }}
          />
        )}

        {/* Simple quantity indicator */}
        {quantity ? <GridItemQuantity quantity={quantity} /> : null}

        {/* Favorite heart icon — top left */}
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
          className={`h-full w-full text-start relative overflow-hidden ${
            disabled || isOverstock || isOutOfStock
              ? "cursor-not-allowed opacity-70"
              : "cursor-pointer"
          }`}
          type="button"
          disabled={disabled || hasActiveTrade || isOverstock || isOutOfStock}
          onClick={handleClick}
          onDoubleClick={(e) => {
            e.preventDefault();
            toggleFavorite(favSide, item.id);
          }}
        >
          {/* Image area — sits above the details strip. Insets (not padding)
              because <Image fill> ignores padding and fills the parent box. */}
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

          {/* Details strip at bottom — soft gradient fades into the image so
              the image stays readable behind the text. */}
          <div className="absolute inset-x-0 bottom-0 px-1.5 pb-1 pt-3 bg-linear-to-t from-black/75 via-black/40 to-transparent">
            <GridItemDetails
              name={item.displayName}
              price={itemPrice}
              rarityColor={rarityColor}
              type={item.type}
            />
          </div>
        </button>

        {/* In cart overlay */}
        {isInCart && (
          <GridInCartOverlay isChroma={item.chroma} rarityColor={rarityColor} />
        )}

        {/* Overstock overlay */}
        {isOverstock && <GridOverstockOverlay />}

        {/* Out of stock overlay */}
        {isOutOfStock && <GridOutOfStockOverlay />}

        {/* Quantity controls - only show when item is selected */}
        {isSelected && !isInCart && !isOverstock && !isOutOfStock && (
          <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center p-1 animate-fade-scale-in">
            <GridQuantityControls
              disabled={hasActiveTrade}
              maxQuantity={selectedMaxQuantity}
              quantity={selectedItem?.selectedQuantity || quantity}
              onDecrease={handleReduceQty}
              onIncrease={handleIncreaseQty}
              onValueChange={handleSetQty}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default memo(GridItemCard);
