"use client";

import type { InventoryRequestBotResponseDto } from "@bloxswaps/dto";
import type { BotResponseDto } from "@bloxswaps/dto/dist/dtos/bot/bot-response.dto";
import { Button, Card, CardBody, CardHeader, addToast } from "@heroui/react";
import { cn } from "@heroui/theme";
import { ArrowClockwiseIcon, ArrowSquareOutIcon, WarningOctagonIcon } from "@phosphor-icons/react";
import type { InventoryItem } from "@web/src/@types/api.responses";
import { useMakeInventoryRequest } from "@web/src/hooks/inventory/useInventory";
import { useInventoryRequestPolling } from "@web/src/hooks/inventory/useInventoryRequestPolling";
import { InventoryViewMode } from "@web/src/hooks/inventory/useSendInventorySync";
import { useDeviceType, useIsMobile } from "@web/src/hooks/util/useDeviceType";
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

interface TradeGridProps {
  data: InventoryItem[];
  isRight?: boolean;
  animateItems?: boolean;
  className?: string;
  customFirstItem?: React.ReactNode;
  usedKey?: string;
  error?: Error | null;
  onRetry?: () => void;
}

const DESKTOP_OVERSCAN = 20;
const MOBILE_OVERSCAN = 14;
const TABLET_OVERSCAN = 16;

function RequestUserInventoryStepper() {
  const t = useTranslations();
  const { inventoryRequest, setInventoryRequest } = useInventoryStore();
  const { startPolling } = useInventoryRequestPolling();
  const isMobile = useIsMobile();
  const [botInfo, setBotInfo] = useState<BotResponseDto | null>(inventoryRequest?.bot ?? null);
  const [pendingAction, setPendingAction] = useState<"none" | "join">("none");

  useEffect(() => {
    if (inventoryRequest?.bot) {
      setBotInfo(inventoryRequest.bot);
    }
  }, [inventoryRequest]);

  const buildJoinLink = useCallback(
    (bot?: BotResponseDto | null) => {
      if (!bot) return null;
      if (isMobile) {
        return `roblox://experiences/start?placeId=142823291&linkCode=${bot.linkCode}`;
      }
      return `https://www.roblox.com/games/142823291/Murder-Mystery-2?privateServerLinkCode=${bot.linkCode}#!/game-instances`;
    },
    [isMobile],
  );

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

      if (pendingAction === "join") {
        openLink(buildJoinLink(data.bot));
      }
      setPendingAction("none");
    },
    [buildJoinLink, openLink, pendingAction, setInventoryRequest, startPolling],
  );

  const handleError = useCallback((error: Error) => {
    addToast({
      title: "Failed to make inventory request",
      description: isAxiosError(error) ? error.response?.data.message : error.message,
      color: "danger",
    });
    setPendingAction("none");
  }, []);

  const { mutate: makeInventoryRequest, isPending } = useMakeInventoryRequest(
    handleSuccess,
    handleError,
  );

  const joinLink = useMemo(() => buildJoinLink(botInfo), [botInfo, buildJoinLink]);
  const profileLink = useMemo(() => buildProfileLink(botInfo), [botInfo, buildProfileLink]);

  const handleJoinClick = useCallback(() => {
    if (joinLink) {
      openLink(joinLink);
      return;
    }
    setPendingAction("join");
    makeInventoryRequest();
  }, [joinLink, makeInventoryRequest, openLink]);

  return (
    <div className="h-full w-full flex items-center justify-center px-4 pb-20 lg:p-4">
      <Card className="w-full h-full max-w-5xl border border-white/10 bg-linear-to-br from-[#0c1224] via-[#0a0f1c] to-[#05080f] shadow-[0_20px_90px_rgba(0,0,0,0.45)]">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
        </CardHeader>

        <CardBody className="w-full h-full px-4">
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
                    {t("PAGES.TRADE.INVENTORY_REQUEST.STEP_1.TRADING_BOT_DESCRIPTION")}
                  </p>
                </div>
              </div>

              <div className="w-full h-full grow">
                <iframe
                  src={process.env.NEXT_PUBLIC_TUTORIAL_VIDEO_URL}
                  title="Trading bot tutorial"
                  className="w-full h-full"
                  allowFullScreen
                />
              </div>

              <div className="flex self-center lg:self-end gap-2 w-full max-w-xs">
                <Button
                  isDisabled={!profileLink}
                  variant="bordered"
                  fullWidth
                  className="border-white/20 bg-white/5 text-white min-w-fit"
                  startContent={<ArrowSquareOutIcon size={16} className="shrink-0" />}
                  onPress={() => openLink(profileLink)}
                >
                  {t("LOGIN_MODAL.OPEN_ROBLOX_PROFILE")}
                </Button>
                <Button
                  className="bg-btn-grad border border-roblox/70 text-white shadow-[0_12px_45px_rgba(215,3,8,0.35)]"
                  fullWidth
                  isLoading={isPending && pendingAction === "join"}
                  onPress={handleJoinClick}
                >
                  {joinLink
                    ? t("PAGES.TRADE.COMMON.JOIN_LOBBY")
                    : t("PAGES.TRADE.INVENTORY_REQUEST.STEP_1.TRADING_BOT_LINK")}
                </Button>
              </div>
            </div>
          </div>
        </CardBody>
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
  } = props;
  const activeTrade = useTradeStore((state) => state.activeTrade);
  const sendTradeActiveTab = useInventoryStore((state) => state.sendTradeActiveTab);
  const isFiltered = useProductFiltersStore((state) => state.isFiltered);
  const deviceType = useDeviceType();
  const t = useTranslations();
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

  // Grid configuration - defines CSS classes without hardcoded column counts
  const gridConfig = useMemo(() => {
    if (deviceType === "mobile") {
      return { cssClasses: "grid-cols-3 xs:grid-cols-4" };
    }
    if (deviceType === "tablet") {
      return { cssClasses: "grid-cols-6 md:grid-cols-7" };
    }
    // For desktop with mobile layout
    return {
      cssClasses: "grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6 3xl:grid-cols-7",
    };
  }, [deviceType]);

  // Dynamic column count calculation
  const gridRef = useRef<HTMLDivElement>(null);
  const [columnCount, setColumnCount] = useState(4); // Default fallback

  // Calculate actual column count from rendered grid
  const calculateColumnCount = useCallback(() => {
    if (!gridRef.current) return;

    const gridElement = gridRef.current.querySelector(".grid");
    if (!gridElement) return;

    const computedStyle = window.getComputedStyle(gridElement);
    const gridTemplateColumns = computedStyle.gridTemplateColumns;

    if (gridTemplateColumns && gridTemplateColumns !== "none") {
      const newColumnCount = gridTemplateColumns.split(" ").length;
      if (newColumnCount !== columnCount && newColumnCount > 0) {
        setColumnCount(newColumnCount);
      }
    }
  }, [columnCount]);

  // Recalculate column count when grid config or window size changes
  useEffect(() => {
    calculateColumnCount();

    const handleResize = () => {
      calculateColumnCount();
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [calculateColumnCount]);

  // Also calculate on mount and when data changes
  // useEffect(() => {
  //   calculateColumnCount();
  // }, [calculateColumnCount, data.length]);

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
      const { hasFirstItem, dataIndex, itemData, isCustomFirst } = resolveItemAtIndex(index);

      if (isCustomFirst) {
        return customFirstItem;
      }

      if (dataIndex >= items.length || !itemData) return null;

      const totalQuantity = itemData.totalQuantity;
      const stockLimit = itemData.stockLimit;
      const availableQuantity = itemData.availableQuantity;
      const userQuantity = itemData.userQuantity;

      const allSkinsQuantity = Math.max(0, stockLimit - totalQuantity);

      const isOverstock =
        (totalQuantity >= stockLimit || !itemData.currentPrices
          ? true
          : new Decimal(itemData.currentPrices.buyPrice).equals(0)) && !isRight;

      const userSideQuantity =
        sendTradeActiveTab === InventoryViewMode.USER ? userQuantity : allSkinsQuantity;

      const shownQuantity = isRight ? availableQuantity : userSideQuantity;

      // Calculate position in grid for data attributes
      // Use the actual index in the grid (including import card if present)
      const row = Math.floor(index / columnCount);
      const col = index % columnCount;
      // Calculate total rows based on the actual total count (including import card)
      const actualTotalCount = hasFirstItem ? items.length + 1 : items.length;
      const totalRows = Math.ceil(actualTotalCount / columnCount);

      // Determine position type for CSS custom properties
      const isTopRow = row === 0;
      const isBottomRow = row >= totalRows - 1;
      const isLeftCol = col === 0;
      const isRightCol = col === columnCount - 1;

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
          className="h-full w-full transition-all duration-300 relative z-10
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
            isRight={isRight}
            item={itemData}
            quantity={shownQuantity}
          />
        </div>
      );
    },
    [customFirstItem, resolveItemAtIndex, isRight, sendTradeActiveTab, columnCount, items.length],
  );

  // Use a simple div for the scroller
  const ScrollerComponent = useCallback(
    (props: ScrollerProps) => {
      return <CustomScroller className="scrollbar-default" {...props} isRight={isRight} />;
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

  // Use the CSS classes from gridConfig
  const gridColumns = gridConfig.cssClasses;

  // Dynamic grid row height - force mobile layout for all devices
  const gridRowHeight = useMemo(() => {
    return "[grid-auto-rows:8rem]";
  }, []);

  const isEmpty = items.length === 0;

  const isEmptyWithFilters = isEmpty && isFiltered(isRight ? "APP" : "USER");

  const isEmptyUserInventory = !isRight && sendTradeActiveTab === InventoryViewMode.USER && isEmpty;

  return (
    <div key={`trade-grid-${usedKey.length > 0 ? usedKey : "default"}`} className="relative h-full">
      {isEmptyUserInventory && <RequestUserInventoryStepper />}
      {isEmptyWithFilters && (
        <div className="h-full w-full flex flex-col items-center justify-center bg-dark-blue-two/30 rounded-md">
          <div className="p-6 text-center flex flex-col items-center justify-center">
            <WarningOctagonIcon className="h-10 w-10 text-yellow-500 mb-2" />
            <h3 className="text-lg font-semibold text-white/90 mb-2">
              {t("PAGES.TRADE.TRADE_GRID.NO_ITEMS_FOUND")}
            </h3>
            <p className="text-white/60 text-sm">
              {t("PAGES.TRADE.TRADE_GRID.TRY_ADJUSTING_FILTERS")}
            </p>
            <div className="mt-4">
              <ResetFiltersButton />
            </div>
          </div>
        </div>
      )}
      {error && (
        <div className="h-full w-full flex flex-col items-center justify-center bg-dark-blue-two/30 rounded-md">
          <div className="p-6 text-center flex flex-col items-center justify-center">
            <WarningOctagonIcon className="h-10 w-10 text-red-500 mb-2" />
            <h3 className="text-lg font-semibold text-white/90 mb-2">
              {t("PAGES.TRADE.TRADE_GRID.FAILED_TO_LOAD")}
            </h3>
            <p className="text-white/60 text-sm mb-4">{error.message}</p>
            {onRetry && (
              <Button
                className="bg-btn-grad text-white font-medium px-6"
                onPress={onRetry}
                startContent={<ArrowClockwiseIcon size={16} />}
              >
                {t("PAGES.TRADE.TRADE_GRID.TRY_AGAIN")}
              </Button>
            )}
          </div>
        </div>
      )}
      {items.length > 0 && (
        <div ref={gridRef} className="h-full w-full">
          <VirtuosoGrid
            className={`h-full ${className} ${isLocked ? "pointer-events-none opacity-70" : ""}`}
            components={{
              Scroller: ScrollerComponent,
              Footer: () => {
                if (deviceType !== "mobile" && deviceType !== "tablet") return null;
                return (
                  <div className="h-20">
                    <div className="h-20" />
                  </div>
                );
              },
            }}
            computeItemKey={(index) => {
              const { dataIndex, isCustomFirst, itemData } = resolveItemAtIndex(index);
              if (isCustomFirst) return `custom-first-${isRight ? "r" : "l"}`;
              return itemData ? `${itemData.id}-${isRight ? "r" : "l"}` : `fallback-${dataIndex}`;
            }}
            itemClassName={`h-full w-full ${isLocked ? "pointer-events-none opacity-70" : ""}`}
            itemContent={renderItem}
            listClassName={cn("grid", gridColumns, gridRowHeight, "place-items-start", "gap-0.5")}
            overscan={overscanCount}
            totalCount={totalCount}
          />
        </div>
      )}
      {isLocked && (
        <div className="absolute inset-0 flex items-center justify-center backdrop-blur-sm bg-black/30">
          <div className="bg-white/10 backdrop-blur-md p-6 rounded-lg text-center">
            <h3 className="text-xl font-semibold text-white mb-2">
              {t("PAGES.TRADE.TRADE_GRID.ACTIVE_TRADE_IN_PROGRESS")}
            </h3>
            <p className="text-white/80">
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
