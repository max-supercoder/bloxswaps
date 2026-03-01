"use client";

import type { InventoryItem } from "@web/src/@types/api.responses";
import OfferTradeCard from "@web/src/components/trade/cards/OfferTradeCard";
import TradeGrid from "@web/src/components/trade/grids/TradeGrid";
import { useDeviceType } from "@web/src/hooks/util/useDeviceType";
import { useFilteredItems } from "@web/src/hooks/util/useFilteredItems";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useProductsStore } from "@web/src/stores/products";
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";
import React, { useMemo } from "react";

export default function ReceiveTrade({
  items,
  siteItemsError,
  onRetrySiteItems,
}: {
  items?: InventoryItem[];
  siteItemsError?: Error | null;
  onRetrySiteItems?: () => void;
}) {
  const deviceType = useDeviceType();
  const isMobileOrTablet = deviceType === "mobile" || deviceType === "tablet";
  const t = useTranslations();
  // Selectively subscribe to only the receive filters
  const { allReceiveItems } = useProductsStore();
  const receiveFilters = useProductFiltersStore((state) => state.filters.receive);

  // Use the centralized hook for filtering
  const filteredData = useFilteredItems(items ?? allReceiveItems, receiveFilters);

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
          data: filteredData,
          isRight: true,
          usedKey: `receive-trade-${deviceType}`,
          error: siteItemsError,
          onRetry: onRetrySiteItems,
        })}
      </div>
    </motion.div>
  );
}
