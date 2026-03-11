"use client";

import { Button } from "@heroui/react";
import { cn } from "@heroui/theme";
import Logo from "@web/public/svg/Logo.svg";
import type { InventoryItem } from "@web/src/@types/api.responses";
import OfferTradeCard from "@web/src/components/trade/cards/OfferTradeCard";
import TradeGrid from "@web/src/components/trade/grids/TradeGrid";
import RobloxIcon from "@web/src/components/ui/icons/svgs/roblox.svg";
import { InventoryViewMode } from "@web/src/hooks/inventory/useSendInventorySync";
import { useDeviceType } from "@web/src/hooks/util/useDeviceType";
import { useFilteredItems } from "@web/src/hooks/util/useFilteredItems";
import { useAuthStore } from "@web/src/stores/auth";
import { useFavoritesStore } from "@web/src/stores/favorites";
import { useInventoryStore } from "@web/src/stores/inventory";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useProductsStore } from "@web/src/stores/products";
import { Decimal } from "decimal.js";
import { motion } from "framer-motion";
import Image from "next/image";
import { useTranslations } from "next-intl";
import React, { useMemo } from "react";
import MobileImportCard from "../cards/ImportCard";

// Skeleton components for TradeGrid background
const TradeGridSkeletonItem = React.memo(function TradeGridSkeletonItem() {
  return (
    <div className="h-full w-full p-0.5 relative blur-[2px]">
      <div className="bg-neutral-700/40 animate-pulse rounded h-full w-full flex flex-col justify-center items-start gap-2 p-2">
        <div className="h-24 w-full rounded-md flex items-center justify-center">
          <div className="h-24 w-24 bg-neutral-600/50 rounded-lg" />
        </div>
        <div className="h-3 w-16 bg-neutral-600/50 rounded-lg" />
        <div className="h-2.5 w-12 bg-neutral-600/50 rounded-lg" />
        <div className="h-2.5 w-12 flex items-center justify-start">
          <div className="h-3 w-3 bg-neutral-600/50 rounded-full" />
          <div className="h-3 w-8 bg-neutral-600/50 rounded-lg ml-1" />
        </div>
      </div>
      {/* <div className="bg-neutral-600/50 h-5 w-5 rounded-full absolute top-2 right-2" /> */}
    </div>
  );
});
TradeGridSkeletonItem.displayName = "TradeGridSkeletonItem";

const TradeGridBackgroundSkeleton = React.memo(
  function TradeGridBackgroundSkeleton() {
    const deviceType = useDeviceType();

    const gridConfig = React.useMemo(() => {
      let columnsClass = "";
      let rowHeightClass = "";
      let itemCount = 20; // Default item count

      if (deviceType === "mobile") {
        columnsClass = "grid-cols-3 xs:grid-cols-4";
        rowHeightClass = "[grid-auto-rows:11rem]";
        itemCount = 10;
      } else if (deviceType === "tablet") {
        columnsClass = "grid-cols-5 md:grid-cols-6";
        rowHeightClass = "[grid-auto-rows:11rem]";
        itemCount = 15;
      } else {
        // Desktop
        columnsClass =
          "grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 4xl:grid-cols-7 5xl:grid-cols-8";
        rowHeightClass = "[grid-auto-rows:11rem]";
      }
      return { columnsClass, rowHeightClass, itemCount };
    }, [deviceType]);

    return (
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div
          className={cn(
            "grid w-full h-full",
            gridConfig.columnsClass,
            gridConfig.rowHeightClass,
            "gap-px", // Minimal gap for background
            "opacity-25", // Overall opacity for the background effect
          )}
        >
          {Array.from({ length: gridConfig.itemCount }).map((_, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: <it's ok here cuz it's just skeletons>
            <TradeGridSkeletonItem
              key={`trade-item-skeleton-loading-${index}`}
            />
          ))}
        </div>
      </div>
    );
  },
);
TradeGridBackgroundSkeleton.displayName = "TradeGridBackgroundSkeleton";

const LoginButton = React.memo(function LoginButton() {
  const { openLoginModal } = useAuthStore();
  const t = useTranslations();

  return (
    <Button
      aria-label="sign in via roblox"
      className="w-full max-w-md py-4 bg-linear-to-r from-[#D31027] to-[#EA384D] border border-white/10 rounded-lg justify-center items-center flex gap-2 hover:brightness-110 transition-colors"
      onPress={openLoginModal}
    >
      <Image alt="roblox-logo" height={18} src={RobloxIcon} width={18} />
      <div className="text-white text-sm leading-4 font-semibold tracking-wide">
        {t("COMMON.SIGN_IN_VIA_ROBLOX")}
      </div>
    </Button>
  );
});

const LogInView = React.memo(function LogInView() {
  const t = useTranslations();

  const deviceType = useDeviceType();
  const isMobileOrTablet = deviceType === "mobile" || deviceType === "tablet";

  return (
    <div className="w-full h-full pt-2">
      <div className="w-full h-full flex items-center max-h-auto min-[912px]:py-0 py-5 relative">
        <div
          className={`${
            isMobileOrTablet ? "w-[90%]" : "w-[75%]"
          } m-auto flex flex-col gap-3.5 items-center justify-center z-10 relative`}
        >
          <Image
            alt="bloxswaps-logo"
            className={`object-cover ${isMobileOrTablet ? "h-8 w-[187px]" : "h-10 w-[234px]"}`}
            loading="lazy"
            unoptimized
            src={Logo}
          />
          <p
            className={`text-center text-white/90 ${
              isMobileOrTablet ? "text-lg" : "text-xl"
            } font-bold`}
          >
            {t("PAGES.TRADE.SEND_TRADE.LOGIN_VIEW.TITLE")}
          </p>
          <p
            className={`text-center text-white/40 ${
              isMobileOrTablet ? "text-xs px-4" : "text-sm"
            } font-normal max-w-sm`}
          >
            {t("PAGES.TRADE.SEND_TRADE.LOGIN_VIEW.SUBTITLE")}
          </p>
          <LoginButton />
        </div>
        <TradeGridBackgroundSkeleton />
      </div>
    </div>
  );
});

// Memoize the ImportCard wrapper to prevent re-creation on render
const MemoizedImportCard = React.memo(function MemoizedImportCard({
  onStartInventorySync,
}: {
  onStartInventorySync: () => void;
}) {
  return <MobileImportCard onClick={onStartInventorySync} />;
});
MemoizedImportCard.displayName = "MemoizedImportCard";

const TradeView = React.memo(function TradeView({
  onStartInventorySync,
  siteItems,
  userItems,
  userInventoryError,
  onRetryUserInventory,
  siteItemsError,
  onRetrySiteItems,
}: {
  onStartInventorySync: () => void;
  siteItems?: InventoryItem[];
  userItems?: InventoryItem[];
  userInventoryError?: Error | null;
  onRetryUserInventory?: () => void;
  siteItemsError?: Error | null;
  onRetrySiteItems?: () => void;
}) {
  // Select the raw source inventories and filters
  const storeSiteInventory = useProductsStore((state) => state.allSendItems);
  const storeUserInventory = useInventoryStore((state) => state.userInventory);
  const filters = useProductFiltersStore((state) => state.filters);
  const { sendTradeActiveTab } = useInventoryStore();

  // Determine the correct source data based on the active tab
  const sourceInventory = useMemo(() => {
    const resolvedSite = siteItems ?? storeSiteInventory;
    const resolvedUser = userItems ?? storeUserInventory;
    return sendTradeActiveTab === InventoryViewMode.SITE
      ? resolvedSite
      : resolvedUser;
  }, [
    sendTradeActiveTab,
    siteItems,
    userItems,
    storeSiteInventory,
    storeUserInventory,
  ]);

  // Use the centralized hook for filtering the selected source data (use buyPrice on send side)
  const filteredData = useFilteredItems(sourceInventory, filters.send, {
    priceField: "buyPrice",
  });

  // Apply favorites filter if enabled
  const sendFavorites = useFavoritesStore((state) => state.favorites.send);
  const showFavoritesOnly = useFavoritesStore(
    (state) => state.showFavoritesOnly.send,
  );
  const hideOverstock = useProductFiltersStore((state) => state.hideOverstock);
  const finalData = useMemo(() => {
    let result = filteredData;
    if (showFavoritesOnly) {
      result = result.filter((item) => sendFavorites.includes(item.id));
    }
    if (hideOverstock) {
      result = result.filter((item) => {
        const isOverstock =
          item.totalQuantity >= item.stockLimit ||
          !item.currentPrices ||
          new Decimal(item.currentPrices.buyPrice).equals(0);
        return !isOverstock;
      });
    }
    return result;
  }, [showFavoritesOnly, filteredData, sendFavorites, hideOverstock]);

  // Memoize the custom first item - only show on desktop
  const customFirstItem = useMemo(
    () => <MemoizedImportCard onStartInventorySync={onStartInventorySync} />,
    [onStartInventorySync],
  );

  const activeError =
    sendTradeActiveTab === InventoryViewMode.USER
      ? userInventoryError
      : siteItemsError;
  const activeRetry =
    sendTradeActiveTab === InventoryViewMode.USER
      ? onRetryUserInventory
      : onRetrySiteItems;

  return (
    <div className="flex-1 pt-0.5">
      {React.createElement(TradeGrid, {
        customFirstItem,
        data: finalData,
        usedKey: "send-trade-desktop",
        error: activeError,
        onRetry: activeRetry,
        hasVisibilityFilters: showFavoritesOnly || hideOverstock,
      })}
    </div>
  );
});

const SendTrade = function SendTrade({
  onStartInventorySync,
  siteItems,
  userItems,
  userInventoryError,
  onRetryUserInventory,
  siteItemsError,
  onRetrySiteItems,
}: {
  onStartInventorySync: () => void;
  siteItems?: InventoryItem[];
  userItems?: InventoryItem[];
  userInventoryError?: Error | null;
  onRetryUserInventory?: () => void;
  siteItemsError?: Error | null;
  onRetrySiteItems?: () => void;
}) {
  const deviceType = useDeviceType();
  const isMobileOrTablet = deviceType === "mobile" || deviceType === "tablet";
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const t = useTranslations();

  const offerCardProps = useMemo(
    () => ({
      body: t("PAGES.TRADE.SEND_TRADE.BODY"),
      subtitle: t("PAGES.TRADE.SEND_TRADE.SUBTITLE"),
      title: t("PAGES.TRADE.SEND_TRADE.TITLE"),
    }),
    [t],
  );

  return (
    <motion.div
      key="SendTradeWrapper"
      initial={{ opacity: 0, translateX: -100 }}
      animate={{ opacity: 1, translateX: 0 }}
      exit={{ opacity: 0, translateX: -100 }}
      className="h-full shrink-0 w-full flex flex-col"
    >
      {!isMobileOrTablet && (
        <div className="shrink-0">
          <OfferTradeCard {...offerCardProps} />
        </div>
      )}
      {isAuthenticated ? (
        <TradeView
          siteItems={siteItems}
          userItems={userItems}
          onStartInventorySync={onStartInventorySync}
          userInventoryError={userInventoryError}
          onRetryUserInventory={onRetryUserInventory}
          siteItemsError={siteItemsError}
          onRetrySiteItems={onRetrySiteItems}
        />
      ) : (
        <LogInView />
      )}
    </motion.div>
  );
};

export default SendTrade;
