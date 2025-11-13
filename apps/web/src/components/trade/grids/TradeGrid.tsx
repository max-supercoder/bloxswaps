"use client";

import { cn } from "@heroui/theme";
import { InventoryItem } from "@web/src/@types/api.responses";
import { useDeviceType } from "@web/src/hooks/useDeviceType";
import { InventoryViewMode } from "@web/src/hooks/useSendInventorySync";
import { useInventoryStore } from "@web/src/stores/inventory";
import { useTradeStore } from "@web/src/stores/trade";
import { Decimal } from "decimal.js";
import { WarningOctagon as WarningOctagonIcon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { VirtuosoGrid } from "react-virtuoso";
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
}

const DESKTOP_OVERSCAN = 20;
const MOBILE_OVERSCAN = 14;
const TABLET_OVERSCAN = 16;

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
  } = props;
  const { activeTrade } = useTradeStore();
  const { sendTradeActiveTab } = useInventoryStore();
  const deviceType = useDeviceType();
  const t = useTranslations();
  const isLocked = !!activeTrade; // Lock the grid if there's an active trade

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
      const endIndex = Math.min(data.length, itemsToPreload);

      data.slice(0, endIndex).forEach((item) => {
        if (item.image) {
          const img = new Image();
          img.src = item.image;
        }
      });
    };

    const timer = setTimeout(preloadImages, 0);
    return () => clearTimeout(timer);
  }, [data, overscanCount]);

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
  }, [calculateColumnCount, gridConfig]);

  // Also calculate on mount and when data changes
  useEffect(() => {
    calculateColumnCount();
  }, [calculateColumnCount, data.length]);

  // Memoize the renderItem function to prevent re-renders
  const renderItem = useCallback(
    (index: number) => {
      // Check if we have a first item (import card for left grid, or custom first item)
      const hasFirstItem = !isRight || (customFirstItem && index === 0);

      // If there's a custom first item and this is the first index
      if (customFirstItem && index === 0) {
        return customFirstItem;
      }

      // Adjust data index based on whether we're showing a first item
      const dataIndex = hasFirstItem && index > 0 ? index - 1 : index;

      if (dataIndex >= data.length || !data[dataIndex]) return null;

      const itemData = data[dataIndex];

      const isOverstock =
        (itemData.availableQuantity >= itemData.stockLimit || !itemData.currentPrices
          ? true
          : new Decimal(itemData.currentPrices.buyPrice).equals(0)) && !isRight;

      const shownQuantity = isRight
        ? itemData.availableQuantity
        : sendTradeActiveTab === InventoryViewMode.USER
          ? itemData.userQuantity
          : 0;

      // Calculate position in grid for data attributes
      // Use the actual index in the grid (including import card if present)
      const row = Math.floor(index / columnCount);
      const col = index % columnCount;
      // Calculate total rows based on the actual total count (including import card)
      const actualTotalCount = hasFirstItem ? data.length + 1 : data.length;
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
    [customFirstItem, data, isRight, sendTradeActiveTab, columnCount],
  );

  // Use a simple div for the scroller
  const ScrollerComponent = useCallback(
    (props: any) => {
      return <CustomScroller className="scrollbar-default" {...props} isRight={isRight} />;
    },
    [isRight],
  );

  // Adjust total count for mobile layout first item
  const totalCount = useMemo(() => {
    if (!isRight) {
      return data.length + 1; // Add one for the mobile import card
    }
    return customFirstItem ? data.length + 1 : data.length;
  }, [data.length, customFirstItem, isRight]);

  // Use the CSS classes from gridConfig
  const gridColumns = gridConfig.cssClasses;

  // Dynamic grid row height - force mobile layout for all devices
  const gridRowHeight = useMemo(() => {
    return "[grid-auto-rows:8rem]";
  }, []);

  return (
    <div key={`trade-grid-${usedKey.length > 0 ? usedKey : "default"}`} className="relative h-full">
      {data.length === 0 && (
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
      {data.length > 0 && (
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
