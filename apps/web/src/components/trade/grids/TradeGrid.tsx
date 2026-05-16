"use client";

import { TradeRole } from "@bloxswaps/database";
import type {
  InventoryItemDetailsResponseDto,
  InventoryRequestBotResponseDto,
  ItemDetailsQuantityResponseDto,
} from "@bloxswaps/dto";
import type { BotResponseDto } from "@bloxswaps/dto/dist/dtos/bot/bot-response.dto";
import { Button, Card, cn, toast } from "@heroui/react";
import { YouTubeEmbed } from "@next/third-parties/google";
import {
  ArrowClockwiseIcon,
  ArrowSquareOutIcon,
  WarningOctagonIcon,
} from "@phosphor-icons/react";
import env from "@web/env.mts";
import { useMakeInventoryRequest } from "@web/src/hooks/inventory/useInventory";
import { useInventoryRequestUpdates } from "@web/src/hooks/inventory/useInventoryRequestUpdates";
import { InventoryViewMode } from "@web/src/hooks/inventory/useSendInventorySync";
import { useDeviceType, useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { useCartStore } from "@web/src/stores/cart";
import { useInventoryStore } from "@web/src/stores/inventory";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useProductsStore } from "@web/src/stores/products";
import { useTradeStore } from "@web/src/stores/trade";
import { isAxiosError } from "axios";
import { Decimal } from "decimal.js";
import { useTranslations } from "next-intl";
import type React from "react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type ScrollerProps, VirtuosoGrid } from "react-virtuoso";
import MobileLogo from "../../layout/header/mobile/MobileLogo";
import GridItemCard, { type TradeCardItem } from "../cards/GridItemCard";
import ResetFiltersButton from "../filters/ResetFiltersButton";
import CustomScroller from "./CustomScroller";

type DisplayItem =
  | ItemDetailsQuantityResponseDto
  | InventoryItemDetailsResponseDto;

interface TradeGridProps {
  data: DisplayItem[];
  role: TradeRole;
  animateItems?: boolean;
  className?: string;
  customFirstItem?: React.ReactNode;
  usedKey?: string;
  error?: Error | null;
  onRetry?: () => void;
  hasVisibilityFilters?: boolean;
}

function projectAppItem(item: ItemDetailsQuantityResponseDto): TradeCardItem {
  const sellPrice = item.currentPrices?.sellPrice?.toString() || "0";
  return {
    id: item.id,
    displayName: item.displayName,
    type: item.type,
    rarity: item.rarity,
    chroma: item.chroma,
    image: item.image ?? null,
    price: sellPrice,
    badgeQuantity: item.appAvailableQuantity,
    maxQuantity: item.appAvailableQuantity,
    state: item.appAvailableQuantity === 0 ? "out-of-stock" : "available",
  };
}

function projectUserItem(
  item: DisplayItem,
  sendTab: InventoryViewMode,
  catalogEntry: ItemDetailsQuantityResponseDto | undefined,
): TradeCardItem {
  const buyPrice = item.currentPrices?.buyPrice?.toString() || "0";
  const userQuantity = "userQuantity" in item ? item.userQuantity : 0;
  const userAvailableQuantity =
    catalogEntry?.userAvailableQuantity ??
    ("userAvailableQuantity" in item ? item.userAvailableQuantity : 0);
  // My Skins tab shows the user's owned count; All Skins shows the deposit
  // headroom remaining for that item.
  const badgeQuantity =
    sendTab === InventoryViewMode.USER ? userQuantity : userAvailableQuantity;

  const noPrice =
    !item.currentPrices || new Decimal(item.currentPrices.buyPrice).equals(0);
  const state =
    noPrice || userAvailableQuantity === 0 ? "overstock" : "available";

  return {
    id: item.id,
    displayName: item.displayName,
    type: item.type,
    rarity: item.rarity,
    chroma: item.chroma,
    image: item.image ?? null,
    price: buyPrice,
    badgeQuantity,
    maxQuantity: userAvailableQuantity,
    state,
  };
}

const DESKTOP_OVERSCAN = 20;
const MOBILE_OVERSCAN = 14;
const TABLET_OVERSCAN = 16;

function RequestUserInventoryStepper() {
  const t = useTranslations();
  const inventoryRequest = useInventoryStore((s) => s.inventoryRequest);
  const setInventoryRequest = useInventoryStore((s) => s.setInventoryRequest);
  const { startPolling } = useInventoryRequestUpdates();
  const isMobile = useIsMobile();
  const [botInfo, setBotInfo] = useState<BotResponseDto | null>(
    inventoryRequest?.bot ?? null,
  );
  useEffect(() => {
    if (inventoryRequest?.bot) {
      setBotInfo(inventoryRequest.bot);
    }
  }, [inventoryRequest]);

  const buildProfileLink = useCallback(
    (bot?: BotResponseDto | null) => {
      if (!bot) return null;
      if (isMobile) {
        return `roblox://navigation/profile_card?userId=${bot.id}`;
      }
      return `https://www.roblox.com/users/${bot.id}/profile`;
    },
    [isMobile],
  );

  const openLink = useCallback((link: string | null) => {
    if (link) {
      window.open(link, "_blank");
    }
  }, []);

  const handleSuccess = useCallback(
    (data: InventoryRequestBotResponseDto) => {
      setInventoryRequest(data);
      setBotInfo(data.bot);
      startPolling();
    },
    [setInventoryRequest, startPolling],
  );

  const handleError = useCallback((error: Error) => {
    toast.danger("Failed to make inventory request", {
      description: isAxiosError(error)
        ? error.response?.data.message
        : error.message,
    });
  }, []);

  const { mutate: makeInventoryRequest, isPending } = useMakeInventoryRequest(
    handleSuccess,
    handleError,
  );

  const profileLink = useMemo(
    () => buildProfileLink(botInfo),
    [botInfo, buildProfileLink],
  );

  const handleRequestInventory = useCallback(() => {
    makeInventoryRequest();
  }, [makeInventoryRequest]);

  return (
    <div className="h-full w-full flex items-center justify-center px-4 pb-20 lg:p-4">
      <Card className="w-full h-full max-w-5xl border border-white/10 bg-overlay">
        <Card.Header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-start gap-3 w-full">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-roblox/40 bg-roblox/15 text-roblox">
              <MobileLogo showSiteName={false} />
            </div>
            <div className="space-y-1">
              <h3 className="text-medium lg:text-xl font-semibold text-white">
                {t("PAGES.TRADE.INVENTORY_REQUEST.TITLE")}
              </h3>
            </div>
          </div>
        </Card.Header>

        <Card.Content className="w-full h-full px-4">
          <div className="flex flex-col gap-4 h-full w-full">
            <div className="flex flex-col w-full h-full items-center gap-3 space-y-4">
              <div className="flex items-center gap-3">
                {/* <Avatar
                  className="h-12 w-12 ring-2 ring-roblox ring-offset-2 ring-offset-[#0b0f1c]"
                  src={botInfo?.image || undefined}
                /> */}
                <div className="flex-1 space-y-2">
                  {/* <p className="text-white font-semibold">{botInfo?.name ?? "BloxSwaps Bot"}</p> */}
                  {/* <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/60">
                    {t("PAGES.TRADE.INVENTORY_REQUEST.TITLE")}
                  </p> */}

                  <p className="text-xs text-white/60">
                    {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_2.BODY")}
                  </p>
                  <p className="text-xs text-white/60">
                    {t(
                      "PAGES.TRADE.INVENTORY_REQUEST.STEP_1.TRADING_BOT_DESCRIPTION",
                    )}
                  </p>
                </div>
              </div>

              <div className="w-full h-full grow">
                <YouTubeEmbed
                  videoid={env.NEXT_PUBLIC_TUTORIAL_YOUTUBE_VIDEO_ID}
                />
              </div>

              <div className="flex self-center lg:self-end gap-2 w-full max-w-xs">
                <Button
                  isDisabled={!profileLink}
                  className="border-white/20 bg-white/5 text-white min-w-fit"
                  fullWidth
                  onPress={() => openLink(profileLink)}
                >
                  <ArrowSquareOutIcon size={16} className="shrink-0" />
                  {t("LOGIN_MODAL.OPEN_ROBLOX_PROFILE")}
                </Button>
                <Button
                  className="bg-btn-grad border border-roblox/70 text-white shadow-[0_12px_45px_rgba(215,3,8,0.35)]"
                  fullWidth
                  isPending={isPending}
                  onPress={handleRequestInventory}
                >
                  {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_1.TRADING_BOT_LINK")}
                </Button>
              </div>
            </div>
          </div>
        </Card.Content>
      </Card>
    </div>
  );
}

function TradeGrid(props: TradeGridProps): React.ReactNode {
  const {
    data,
    role,
    animateItems = false,
    className = "",
    customFirstItem,
    usedKey = "",
    error = null,
    onRetry,
    hasVisibilityFilters = false,
  } = props;
  const activeTrade = useTradeStore((state) => state.activeTrade);
  const sendTradeActiveTab = useInventoryStore(
    (state) => state.sendTradeActiveTab,
  );
  const allItems = useProductsStore((state) => state.allItems);
  const isFiltered = useProductFiltersStore((state) => state.isFiltered);
  const selectedSendItems = useCartStore((state) => state.selectedSendItems);
  const selectedReceiveItems = useCartStore(
    (state) => state.selectedReceiveItems,
  );
  const addSendItem = useCartStore((state) => state.addSendItem);
  const addReceiveItem = useCartStore((state) => state.addReceiveItem);
  const removeFromSendItems = useCartStore(
    (state) => state.removeItemFromSelectedSendItems,
  );
  const removeFromReceiveItems = useCartStore(
    (state) => state.removeItemFromSelectedReceiveItems,
  );
  const setItemQuantity = useCartStore((state) => state.setItemQuantity);
  const deviceType = useDeviceType();
  const t = useTranslations();
  const isRTL = useIsRTL();
  const isLocked = !!activeTrade;

  const items = data;

  const catalogById = useMemo(
    () => new Map(allItems.map((item) => [item.id, item] as const)),
    [allItems],
  );

  const selectedQuantityById = useMemo(() => {
    const source =
      role === TradeRole.APP ? selectedReceiveItems : selectedSendItems;
    return new Map(source.map((it) => [it.id, it.selectedQuantity] as const));
  }, [role, selectedReceiveItems, selectedSendItems]);

  // Use ref to ensure animation only happens on initial mount
  const hasAnimated = useRef(false);
  if (animateItems && !hasAnimated.current) {
    hasAnimated.current = true;
  }

  // Set overscan based on device type
  const overscanCount = useMemo(() => {
    switch (deviceType) {
      case "mobile":
        return MOBILE_OVERSCAN;
      case "tablet":
        return TABLET_OVERSCAN;
      default:
        return DESKTOP_OVERSCAN;
    }
  }, [deviceType]);

  // Preload images for visible and nearby items
  useEffect(() => {
    const preloadImages = () => {
      const itemsToPreload = overscanCount * 2;
      const endIndex = Math.min(items.length, itemsToPreload);

      items.slice(0, endIndex).forEach((item) => {
        if (item.image) {
          const img = new Image();
          img.src = item.image;
        }
      });
    };

    const timer = setTimeout(preloadImages, 0);
    return () => clearTimeout(timer);
  }, [items, overscanCount]);

  // Auto-fill grid: column count adapts to container width based on a min cell
  // size, the same approach SkinsMonkey uses. Cell minimums sized to keep cards
  // ~120-160px on every viewport.
  const gridColumns =
    "grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] xs:grid-cols-[repeat(auto-fill,minmax(8rem,1fr))]";

  const gridRef = useRef<HTMLDivElement>(null);
  const [columnCount, setColumnCount] = useState(4);
  // Square-card row height: matches the rendered cell width so cards stay 1:1
  // regardless of viewport. Set as a CSS var so VirtuosoGrid's listClassName
  // can consume it via tailwind arbitrary value.
  const [cellSize, setCellSize] = useState<number | null>(null);

  const measureGrid = useCallback(() => {
    if (!gridRef.current) return;
    const gridElement = gridRef.current.querySelector<HTMLElement>(".grid");
    if (!gridElement) return;
    const cs = window.getComputedStyle(gridElement);
    const tracks = cs.gridTemplateColumns
      .split(" ")
      .map((t) => Number.parseFloat(t))
      .filter((n) => Number.isFinite(n) && n > 0);
    const firstTrack = tracks[0];
    if (firstTrack === undefined) return;

    const newColumnCount = tracks.length;
    setColumnCount((prev) => (prev === newColumnCount ? prev : newColumnCount));

    const newCellSize = Math.round(firstTrack);
    setCellSize((prev) =>
      prev !== null && Math.abs(prev - newCellSize) < 1 ? prev : newCellSize,
    );
  }, []);

  useEffect(() => {
    measureGrid();
    let rafId: number;
    const handleResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(measureGrid);
    };
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(rafId);
    };
  }, [measureGrid]);

  const resolveItemAtIndex = useCallback(
    (index: number) => {
      const hasFirstItem =
        role === TradeRole.USER || (customFirstItem && index === 0);
      const isCustomFirst = !!customFirstItem && index === 0;
      const dataIndex = hasFirstItem && index > 0 ? index - 1 : index;
      const itemData = items[dataIndex];

      return { hasFirstItem, dataIndex, itemData, isCustomFirst };
    },
    [customFirstItem, role, items],
  );

  const renderItem = useCallback(
    (index: number) => {
      const { hasFirstItem, dataIndex, itemData, isCustomFirst } =
        resolveItemAtIndex(index);

      if (isCustomFirst) return customFirstItem;
      if (dataIndex >= items.length || !itemData) return null;

      const catalogEntry = catalogById.get(itemData.id);
      const cardItem =
        role === TradeRole.APP
          ? projectAppItem(itemData as ItemDetailsQuantityResponseDto)
          : projectUserItem(itemData, sendTradeActiveTab, catalogEntry);

      const cartSide = role === TradeRole.APP ? "receive" : "send";

      const onAdd = () => {
        if (role === TradeRole.APP) {
          addReceiveItem(itemData as ItemDetailsQuantityResponseDto);
          return;
        }
        // Both tabs route through the site catalog: it carries the
        // userAvailableQuantity cap. When sourced from My Skins we also pass
        // userQuantity through so the cart can guard against sending more
        // than the user owns.
        const entry =
          catalogEntry ?? (itemData as ItemDetailsQuantityResponseDto);
        const userQuantity =
          "userQuantity" in itemData ? itemData.userQuantity : undefined;
        addSendItem(
          userQuantity !== undefined ? { ...entry, userQuantity } : entry,
        );
      };

      const onRemove = () => {
        const target = { id: itemData.id };
        if (role === TradeRole.APP) removeFromReceiveItems(target);
        else removeFromSendItems(target);
      };

      const onSetQuantity = (quantity: number) => {
        setItemQuantity(cartSide, itemData, quantity);
      };

      const row = Math.floor(index / columnCount);
      const col = index % columnCount;
      const actualTotalCount = hasFirstItem ? items.length + 1 : items.length;
      const totalRows = Math.ceil(actualTotalCount / columnCount);

      const isTopRow = row === 0;
      const isBottomRow = row >= totalRows - 1;
      const isLeftCol = isRTL ? col === columnCount - 1 : col === 0;
      const isRightCol = isRTL ? col === 0 : col === columnCount - 1;

      let positionType = "center";
      if (isTopRow && isLeftCol) positionType = "top-left";
      else if (isTopRow && isRightCol) positionType = "top-right";
      else if (isBottomRow && isLeftCol) positionType = "bottom-left";
      else if (isBottomRow && isRightCol) positionType = "bottom-right";
      else if (isTopRow) positionType = "top";
      else if (isBottomRow) positionType = "bottom";
      else if (isLeftCol) positionType = "left";
      else if (isRightCol) positionType = "right";

      return (
        <div
          className="h-full w-full transition-[transform,box-shadow] duration-300 relative z-10 will-change-transform
                     md:hover:scale-105 md:hover:z-50 md:hover:shadow-[0_25px_50px_rgba(255,255,255,0.05)]
                     md:hover:before:absolute md:hover:before:inset-0 md:hover:before:-z-10
                     md:hover:before:bg-black/40 md:hover:before:backdrop-blur-sm md:hover:before:rounded-md
                     data-[position=top-left]:md:hover:translate-x-2 data-[position=top-left]:md:hover:translate-y-2
                     data-[position=top-right]:md:hover:-translate-x-2 data-[position=top-right]:md:hover:translate-y-2
                     data-[position=bottom-left]:md:hover:translate-x-2 data-[position=bottom-left]:md:hover:-translate-y-2
                     data-[position=bottom-right]:md:hover:-translate-x-2 data-[position=bottom-right]:md:hover:-translate-y-2
                     data-[position=top]:md:hover:translate-y-2
                     data-[position=bottom]:md:hover:-translate-y-2
                     data-[position=left]:md:hover:translate-x-2
                     data-[position=right]:md:hover:-translate-x-2
                     data-[position=center]:md:hover:-translate-y-1.5"
          data-col={col}
          data-position={positionType}
          data-row={row}
        >
          <GridItemCard
            disabled={isLocked}
            item={cardItem}
            tradeRole={role}
            selectedQuantity={selectedQuantityById.get(itemData.id)}
            onAdd={onAdd}
            onRemove={onRemove}
            onSetQuantity={onSetQuantity}
          />
        </div>
      );
    },
    [
      customFirstItem,
      resolveItemAtIndex,
      role,
      isRTL,
      isLocked,
      sendTradeActiveTab,
      selectedQuantityById,
      catalogById,
      addSendItem,
      addReceiveItem,
      removeFromSendItems,
      removeFromReceiveItems,
      setItemQuantity,
      columnCount,
      items.length,
    ],
  );

  const ScrollerComponent = useCallback(
    (props: ScrollerProps) => (
      <CustomScroller
        className="scrollbar-default"
        {...props}
        isRight={role === TradeRole.APP}
      />
    ),
    [role],
  );

  // USER side always reserves a slot for the mobile import card.
  const totalCount = useMemo(() => {
    if (role === TradeRole.USER) return items.length + 1;
    return customFirstItem ? items.length + 1 : items.length;
  }, [items.length, customFirstItem, role]);

  // Square cells: row height tracks the measured column width via a CSS var.
  // Falls back to 8rem until the first measurement so the initial paint is
  // never zero-height.
  const gridRowHeight = "[grid-auto-rows:var(--card-size,8rem)]";

  const isEmpty = items.length === 0;
  const hasActiveFilters = isFiltered(role) || hasVisibilityFilters;
  const isEmptyUserInventory =
    role === TradeRole.USER &&
    sendTradeActiveTab === InventoryViewMode.USER &&
    isEmpty &&
    !hasActiveFilters;

  return (
    <div
      key={`trade-grid-${usedKey.length > 0 ? usedKey : "default"}`}
      className="relative h-full"
    >
      {error ? (
        <div className="h-full w-full flex flex-col items-center justify-center rounded-xl animate-slide-fade-in">
          <div className="p-8 text-center flex flex-col items-center justify-center">
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mb-4">
              <WarningOctagonIcon className="h-7 w-7 text-red-500" />
            </div>
            <h3 className="text-lg font-semibold text-white/90 mb-1">
              {t("PAGES.TRADE.TRADE_GRID.FAILED_TO_LOAD")}
            </h3>
            <p className="text-white/60 text-sm mb-5">{error.message}</p>
            {onRetry && (
              <Button
                className="bg-linear-to-r from-[#D31027] to-accent text-white font-medium px-6 rounded-lg border border-white/10"
                onPress={onRetry}
              >
                <ArrowClockwiseIcon size={16} />
                {t("PAGES.TRADE.TRADE_GRID.TRY_AGAIN")}
              </Button>
            )}
          </div>
        </div>
      ) : isEmpty && hasActiveFilters ? (
        <div className="h-full w-full flex flex-col items-center justify-center rounded-xl animate-slide-fade-in">
          <div className="p-8 text-center flex flex-col items-center justify-center">
            <div className="w-14 h-14 rounded-2xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center mb-4">
              <WarningOctagonIcon className="h-7 w-7 text-yellow-500" />
            </div>
            <h3 className="text-lg font-semibold text-white/90 mb-1">
              {t("PAGES.TRADE.TRADE_GRID.NO_ITEMS_FOUND")}
            </h3>
            <p className="text-white/60 text-sm mb-5">
              {t("PAGES.TRADE.TRADE_GRID.TRY_ADJUSTING_FILTERS")}
            </p>
            <ResetFiltersButton side={role} />
          </div>
        </div>
      ) : isEmptyUserInventory ? (
        <RequestUserInventoryStepper />
      ) : items.length > 0 ? (
        <div
          ref={gridRef}
          className="h-full w-full"
          style={
            cellSize !== null
              ? ({ "--card-size": `${cellSize}px` } as React.CSSProperties)
              : undefined
          }
        >
          <VirtuosoGrid
            className={`h-full ${className} ${isLocked ? "pointer-events-none opacity-70" : ""}`}
            components={{
              Scroller: ScrollerComponent,
              Footer: () => {
                if (deviceType !== "mobile" && deviceType !== "tablet")
                  return null;
                return (
                  <div className="h-20">
                    <div className="h-20" />
                  </div>
                );
              },
            }}
            computeItemKey={(index) => {
              const { dataIndex, isCustomFirst, itemData } =
                resolveItemAtIndex(index);
              if (isCustomFirst) return `custom-first-${role}`;
              return itemData
                ? `${itemData.id}-${role}`
                : `fallback-${dataIndex}`;
            }}
            itemClassName={`h-full w-full ${isLocked ? "pointer-events-none opacity-70" : ""}`}
            itemContent={renderItem}
            listClassName={cn(
              "grid",
              gridColumns,
              gridRowHeight,
              "place-items-start",
              "gap-0.5",
            )}
            overscan={overscanCount}
            totalCount={totalCount}
          />
        </div>
      ) : null}
      {isLocked && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 animate-fade-in">
          <div className="p-6 rounded-lg text-center border border-white/8 bg-overlay max-w-xs mx-4 animate-fade-scale-in">
            <h3 className="text-lg font-semibold text-white mb-1.5">
              {t("PAGES.TRADE.TRADE_GRID.ACTIVE_TRADE_IN_PROGRESS")}
            </h3>
            <p className="text-white/70 text-sm">
              {t("PAGES.TRADE.TRADE_GRID.ACTIVE_TRADE_IN_PROGRESS_DESCRIPTION")}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// Set displayName for debugging
TradeGrid.displayName = "TradeGrid";

export default memo(TradeGrid);
