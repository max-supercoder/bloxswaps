"use client";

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
import { useInventoryRequestPolling } from "@web/src/hooks/inventory/useInventoryRequestPolling";
import { InventoryViewMode } from "@web/src/hooks/inventory/useSendInventorySync";
import { useDeviceType, useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { useInventoryStore } from "@web/src/stores/inventory";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useTradeStore } from "@web/src/stores/trade";
import { isAxiosError } from "axios";
import { Decimal } from "decimal.js";
import { useTranslations } from "next-intl";
import type React from "react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type ScrollerProps, VirtuosoGrid } from "react-virtuoso";
import MobileLogo from "../../layout/header/mobile/MobileLogo";
import GridItemCard from "../cards/GridItemCard";
import ResetFiltersButton from "../filters/ResetFiltersButton";
import CustomScroller from "./CustomScroller";

type DisplayItem =
  | ItemDetailsQuantityResponseDto
  | InventoryItemDetailsResponseDto;

interface TradeGridProps {
  data: DisplayItem[];
  isRight?: boolean;
  animateItems?: boolean;
  className?: string;
  customFirstItem?: React.ReactNode;
  usedKey?: string;
  error?: Error | null;
  onRetry?: () => void;
  hasVisibilityFilters?: boolean;
}

const DESKTOP_OVERSCAN = 20;
const MOBILE_OVERSCAN = 14;
const TABLET_OVERSCAN = 16;

function RequestUserInventoryStepper() {
  const t = useTranslations();
  const inventoryRequest = useInventoryStore((s) => s.inventoryRequest);
  const setInventoryRequest = useInventoryStore((s) => s.setInventoryRequest);
  const { startPolling } = useInventoryRequestPolling();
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

/**
 * Trade Grid
 * @param data - The data to display in the grid
 * @param isRight - Whether the grid is on the right side
 * @param animateItems - Whether to animate the items
 * @param className - The className to apply to the grid
 */
function TradeGrid(props: TradeGridProps): React.ReactNode {
  const {
    data,
    isRight = false,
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
  const isFiltered = useProductFiltersStore((state) => state.isFiltered);
  const deviceType = useDeviceType();
  const t = useTranslations();
  const isRTL = useIsRTL();
  const isLocked = !!activeTrade; // Lock the grid if there's an active trade

  const items = data;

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

  // Memoize the renderItem function to prevent re-renders
  const resolveItemAtIndex = useCallback(
    (index: number) => {
      const hasFirstItem = !isRight || (customFirstItem && index === 0);
      const isCustomFirst = !!customFirstItem && index === 0;
      const dataIndex = hasFirstItem && index > 0 ? index - 1 : index;
      const itemData = items[dataIndex];

      return { hasFirstItem, dataIndex, itemData, isCustomFirst };
    },
    [customFirstItem, isRight, items],
  );

  const renderItem = useCallback(
    (index: number) => {
      const { hasFirstItem, dataIndex, itemData, isCustomFirst } =
        resolveItemAtIndex(index);

      if (isCustomFirst) {
        return customFirstItem;
      }

      if (dataIndex >= items.length || !itemData) return null;

      const appAvailableQuantity =
        "appAvailableQuantity" in itemData ? itemData.appAvailableQuantity : 0;
      const userAvailableQuantity =
        "userAvailableQuantity" in itemData
          ? itemData.userAvailableQuantity
          : 0;
      const userQuantity =
        "userQuantity" in itemData ? itemData.userQuantity : 0;

      const isOverstock =
        (userAvailableQuantity === 0 || !itemData.currentPrices
          ? true
          : new Decimal(itemData.currentPrices.buyPrice).equals(0)) && !isRight;

      const isOutOfStock = isRight && appAvailableQuantity === 0;

      const userSideQuantity =
        sendTradeActiveTab === InventoryViewMode.USER
          ? userQuantity
          : userAvailableQuantity;

      const shownQuantity = isRight ? appAvailableQuantity : userSideQuantity;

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
            key={`${itemData.id}-${itemData.rarity}-${isRight ? "right" : "left"}-grid`}
            isOverstock={isOverstock}
            isOutOfStock={isOutOfStock}
            isRight={isRight}
            item={itemData}
            quantity={shownQuantity}
          />
        </div>
      );
    },
    [
      customFirstItem,
      resolveItemAtIndex,
      isRight,
      isRTL,
      sendTradeActiveTab,
      columnCount,
      items.length,
    ],
  );

  // Use a simple div for the scroller
  const ScrollerComponent = useCallback(
    (props: ScrollerProps) => {
      return (
        <CustomScroller
          className="scrollbar-default"
          {...props}
          isRight={isRight}
        />
      );
    },
    [isRight],
  );

  // Adjust total count for mobile layout first item
  const totalCount = useMemo(() => {
    if (!isRight) {
      return items.length + 1; // Add one for the mobile import card
    }
    return customFirstItem ? items.length + 1 : items.length;
  }, [items.length, customFirstItem, isRight]);

  // Square cells: row height tracks the measured column width via a CSS var.
  // Falls back to 8rem until the first measurement so the initial paint is
  // never zero-height.
  const gridRowHeight = "[grid-auto-rows:var(--card-size,8rem)]";

  const isEmpty = items.length === 0;
  const hasActiveFilters =
    isFiltered(isRight ? "APP" : "USER") || hasVisibilityFilters;
  const isEmptyUserInventory =
    !isRight &&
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
            <ResetFiltersButton side={isRight ? "APP" : "USER"} />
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
              if (isCustomFirst) return `custom-first-${isRight ? "r" : "l"}`;
              return itemData
                ? `${itemData.id}-${isRight ? "r" : "l"}`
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
