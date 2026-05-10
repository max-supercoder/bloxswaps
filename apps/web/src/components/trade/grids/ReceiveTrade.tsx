"use client";

import { TradeRole } from "@bloxswaps/database";
import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import OfferTradeCard from "@web/src/components/trade/cards/OfferTradeCard";
import TradeGrid from "@web/src/components/trade/grids/TradeGrid";
import { useDeviceType } from "@web/src/hooks/util/useDeviceType";
import { useFilteredItems } from "@web/src/hooks/util/useFilteredItems";
import { useFavoritesStore } from "@web/src/stores/favorites";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useProductsStore } from "@web/src/stores/products";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import React, { useMemo } from "react";

export default function ReceiveTrade({
  items,
  siteItemsError,
  onRetrySiteItems,
}: {
  items?: ItemDetailsQuantityResponseDto[];
  siteItemsError?: Error | null;
  onRetrySiteItems?: () => void;
}) {
  const deviceType = useDeviceType();
  const isMobileOrTablet = deviceType === "mobile" || deviceType === "tablet";
  const t = useTranslations();
  // Selectively subscribe to only the receive filters
  const { allReceiveItems } = useProductsStore();
  const receiveFilters = useProductFiltersStore(
    (state) => state.filters.receive,
  );

  // Use the centralized hook for filtering
  const filteredData = useFilteredItems(
    items ?? allReceiveItems,
    receiveFilters,
  );

  // Apply favorites and visibility filters
  const receiveFavorites = useFavoritesStore(
    (state) => state.favorites.receive,
  );
  const showFavoritesOnly = useFavoritesStore(
    (state) => state.showFavoritesOnly.receive,
  );
  const hideOutOfStock = useProductFiltersStore(
    (state) => state.hideOutOfStock,
  );
  const finalData = useMemo(() => {
    let result = filteredData;
    if (showFavoritesOnly) {
      result = result.filter((item) => receiveFavorites.includes(item.id));
    }
    if (hideOutOfStock) {
      result = result.filter((item) => item.appAvailableQuantity > 0);
    }
    return result;
  }, [showFavoritesOnly, filteredData, receiveFavorites, hideOutOfStock]);

  const offerCardProps = useMemo(
    () => ({
      body: t("PAGES.TRADE.RECEIVE_TRADE.BODY"),
      isRight: true,
      subtitle: t("PAGES.TRADE.RECEIVE_TRADE.SUBTITLE"),
      title: t("PAGES.TRADE.RECEIVE_TRADE.TITLE"),
    }),
    [t],
  );

  return (
    <motion.div
      key="ReceiveTradeWrapper"
      initial={{ opacity: 0, translateX: 100 }}
      animate={{ opacity: 1, translateX: 0 }}
      exit={{ opacity: 0, translateX: 100 }}
      className="h-full shrink-0 w-full flex flex-col overflow-hidden"
    >
      {!isMobileOrTablet && (
        <div className="shrink-0">
          <OfferTradeCard {...offerCardProps} />
        </div>
      )}
      <div className="flex-1 pt-0.5">
        {React.createElement(TradeGrid, {
          animateItems: true,
          data: finalData,
          role: TradeRole.APP,
          usedKey: `receive-trade-${deviceType}`,
          error: siteItemsError,
          onRetry: onRetrySiteItems,
          hasVisibilityFilters: showFavoritesOnly || hideOutOfStock,
        })}
      </div>
    </motion.div>
  );
}
