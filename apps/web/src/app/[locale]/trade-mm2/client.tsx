"use client";
import { BotTradeStatus } from "@bloxswaps/database";
import { addToast, useDisclosure } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import type { InventoryItem } from "@web/src/@types/api.responses";

import MobileStartTradeButton from "@web/src/components/trade/MobileStartTradeButton";
import TradeTabs from "@web/src/components/trade/MobileTradeTabs";
import CartModal from "@web/src/components/trade/modals/CartModal";
import CartReplacementModal from "@web/src/components/trade/modals/CartReplacementModal";
import JoinTradeLobbyModal from "@web/src/components/trade/modals/JoinTradeLobbyModal";
import CreatorProgressPopover from "@web/src/components/trade/referral/CreatorProgressPopover";
import { useActiveInventoryRequestQuery } from "@web/src/hooks/inventory/useActiveInventoryRequestQuery";
import { useInventoryRequestPolling } from "@web/src/hooks/inventory/useInventoryRequestPolling";
import { useActiveTradeQuery } from "@web/src/hooks/trade/useActiveTradeQuery";
import { useCreateTrade } from "@web/src/hooks/trade/useTrade";
import { useTradePolling } from "@web/src/hooks/trade/useTradePolling";
import { useDeviceType } from "@web/src/hooks/util/useDeviceType";
import { apiService } from "@web/src/lib/api";
import { useAuthStore } from "@web/src/stores/auth";
import { useCartStore } from "@web/src/stores/cart";
import { useInventoryStore } from "@web/src/stores/inventory";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useProductsStore } from "@web/src/stores/products";
import { useReferralStore } from "@web/src/stores/referral";
import { useTradeStore } from "@web/src/stores/trade";
import { isAxiosError } from "axios";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo } from "react";
import TradePageLoader from "./_components/TradePageLoader";

const ReceiveTrade = dynamic(() => import("@web/src/components/trade/grids/ReceiveTrade"));

const SendTrade = dynamic(() => import("@web/src/components/trade/grids/SendTrade"));

const MidFilters = dynamic(() => import("@web/src/components/trade/filters/MidFilters"));
const EMPTY_ITEMS: InventoryItem[] = [];

export default function Client() {
  const t = useTranslations();
  const searchParams = useSearchParams();
  const refCode = searchParams.get("ref");
  const searchQuery = searchParams.get("search");

  const openReferralModal = useReferralStore((state) => state.openModal);

  const { isAuthenticated, openLoginModal, isInitialized } = useAuthStore();
  const { setSiteInventory, setUserInventory, userInventory } = useInventoryStore();
  const { setAllReceiveItems, setAllItems, allItems, allReceiveItems } = useProductsStore();
  const { startPolling: startTradePolling } = useTradePolling();
  const { startPolling: startInventoryRequestPolling } = useInventoryRequestPolling();

  const siteItemsQuery = useQuery({
    queryKey: ["trade-mm2", "site-items"],
    queryFn: () => apiService.inventory.getItems(),
    retry: 3,
  });

  const userInventoryQuery = useQuery({
    queryKey: ["user-inventory"],
    queryFn: () => apiService.inventory.get(),
    enabled: isInitialized && isAuthenticated,
    retry: 3,
  });

  const siteItems = useMemo(() => siteItemsQuery.data ?? EMPTY_ITEMS, [siteItemsQuery.data]);
  const fetchedUserInventory = useMemo(
    () => userInventoryQuery.data ?? EMPTY_ITEMS,
    [userInventoryQuery.data],
  );

  useActiveInventoryRequestQuery();

  useEffect(() => {
    // Wait until auth state is fully initialized and not in a loading transition.
    if (!isInitialized || !refCode) {
      return;
    }

    if (isAuthenticated) {
      openReferralModal(refCode);
    } else {
      openLoginModal();
    }
  }, [refCode, isAuthenticated, isInitialized, openReferralModal, openLoginModal]);

  // Initialize receive filters from search query param (e.g. from homepage carousel)
  useEffect(() => {
    if (searchQuery) {
      const { filters, setFilters } = useProductFiltersStore.getState();
      setFilters({
        ...filters,
        receive: {
          ...filters.receive,
          searchQuery,
          displayedSearchQuery: searchQuery,
        },
      });
    }
  }, [searchQuery]);

  useEffect(() => {
    setSiteInventory(siteItems);
    setAllItems(siteItems);
    setAllReceiveItems(
      siteItems
        .filter((item) => item.availableQuantity > 0)
        .filter((item) => item.currentPrices.sellPrice),
    );
  }, [setAllItems, setAllReceiveItems, setSiteInventory, siteItems]);

  const {
    isOpen: isJoinTradeLobbyModalOpen,
    onOpen: onJoinTradeLobbyModalOpen,
    onClose: onJoinTradeLobbyModalClose,
  } = useDisclosure();

  const {
    isOpen: isCartModalOpen,
    onOpen: onCartModalOpen,
    onClose: onCartModalClose,
  } = useDisclosure();

  const { selectedReceiveItems, selectedSendItems } = useCartStore();
  const { activeTrade, setActiveTrade, setCurrentStep } = useTradeStore();

  useActiveTradeQuery();

  const deviceType = useDeviceType();
  const isMobileOrTablet = deviceType === "mobile" || deviceType === "tablet";
  const isDesktop = deviceType === "desktop";

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      setUserInventory([]);
      return;
    }

    if (isAuthenticated) {
      setUserInventory(fetchedUserInventory);
    }
  }, [fetchedUserInventory, isAuthenticated, isInitialized, setUserInventory]);

  const currentItems = allItems.length > 0 ? allItems : siteItems;
  const currentUserInventory = isAuthenticated
    ? userInventory.length > 0
      ? userInventory
      : fetchedUserInventory
    : [];
  const currentReceiveItems =
    allReceiveItems.length > 0
      ? allReceiveItems
      : currentItems
          .filter((item) => item.availableQuantity > 0)
          .filter((item) => item.currentPrices.sellPrice);

  const receiveItems = useMemo(() => currentReceiveItems, [currentReceiveItems]);

  const siteItemsError = siteItemsQuery.error ?? null;
  const userInventoryError = userInventoryQuery.error ?? null;
  const onRetrySiteItems = () => siteItemsQuery.refetch();
  const onRetryUserInventory = () => userInventoryQuery.refetch();

  const shouldShowInitialLoader =
    (siteItemsQuery.isPending || siteItemsQuery.isFetching) && currentItems.length === 0;

  const { mutate: createTrade, isPending: isCreateTradeLoading } = useCreateTrade(
    async (responseData) => {
      // On success
      addToast({
        title: t("PAGES.TRADE.CREATE.SUCCESS.TITLE"),
        description: t("PAGES.TRADE.CREATE.SUCCESS.DESCRIPTION"),
        color: "success",
      });
      const currentStep = responseData.botTrades
        .filter((bt) => bt.status === BotTradeStatus.IN_PROGRESS)
        .sort((a, b) => a.executionOrder - b.executionOrder) // sort by execution order in ascending order
        .at(0);

      setActiveTrade(responseData);
      setCurrentStep(currentStep ?? null);
      startTradePolling();
      onJoinTradeLobbyModalOpen();
    },
    (error) => {
      // On error
      console.log(error);

      if (isAxiosError(error)) {
        const errorMessage = Array.isArray(error.response?.data.message)
          ? error.response?.data.message.join("\n")
          : error.response?.data.message;
        addToast({
          title: t("PAGES.TRADE.CREATE.ERROR.TITLE"),
          description: errorMessage,
          color: "danger",
        });
      } else {
        addToast({
          title: t("PAGES.TRADE.CREATE.ERROR.GENERIC.TITLE"),
          description: error.message,
          color: "danger",
        });
      }
    },
  );

  const onStartTrade = () => {
    if (isAuthenticated) {
      createTrade({
        giveItems: selectedSendItems.map((item) => ({
          id: item.id,
          quantity: item.selectedQuantity,
        })),
        receiveItems: selectedReceiveItems.map((item) => ({
          id: item.id,
          quantity: item.selectedQuantity,
        })),
      });
    } else {
      openLoginModal();
    }
  };

  if (shouldShowInitialLoader) {
    return <TradePageLoader />;
  }

  return (
    <div
      className="w-full h-dvh relative overflow-hidden bg-[#06080DCC] bg-cover scroll-pt-36 will-change-transform"
      style={{
        // this is to enable GPU acceleration for the page on Safari
        transform: "translate3d(0, 0, 0)",
      }}
    >
      {isMobileOrTablet && (
        // Mobile/Tablet View
        <div className="h-full flex flex-col gap-2 relative">
          <TradeTabs
            receiveItems={receiveItems}
            siteItems={currentItems}
            userItems={currentUserInventory}
            onStartInventorySync={startInventoryRequestPolling}
            userInventoryError={userInventoryError}
            onRetryUserInventory={onRetryUserInventory}
            siteItemsError={siteItemsError}
            onRetrySiteItems={onRetrySiteItems}
          />
          {!activeTrade && <MobileStartTradeButton openCartModal={onCartModalOpen} />}
          {isCartModalOpen && (
            <CartModal
              isOpen={isCartModalOpen}
              onClose={onCartModalClose}
              onOpenChange={onCartModalOpen}
              onStartTrade={onStartTrade}
            />
          )}
          {/*We retired teh components below because @JoinTradeModal basically does everything now */}
          {/* {isViewTradeModalOpen && (
            <ViewTradeModal
              isOpen={isViewTradeModalOpen}
              receiveItems={selectedReceiveItems}
              sendItems={selectedSendItems}
              onClose={onViewTradeModalClose}
            />
          )} */}

          {/* {activeTrade && (
            <MobileTradeBottomNav
              itemCount={selectedReceiveItems.length + selectedSendItems.length}
              onJoinTrade={onJoinTradeLobbyModalOpen}
              onViewTrade={onViewTradeModalOpen}
            />
          )} */}
        </div>
      )}
      {isDesktop && (
        // Desktop View
        <motion.div className="grid grid-cols-[1fr_260px_1fr] gap-5 justify-center h-full px-4">
          <AnimatePresence initial={true}>
            <SendTrade
              key="trade-send"
              siteItems={currentItems}
              userItems={currentUserInventory}
              onStartInventorySync={startInventoryRequestPolling}
              userInventoryError={userInventoryError}
              onRetryUserInventory={onRetryUserInventory}
              siteItemsError={siteItemsError}
              onRetrySiteItems={onRetrySiteItems}
            />
            <MidFilters
              key="trade-filters"
              startTradeLoading={isCreateTradeLoading}
              onJoinTradeLobbyModalOpen={onJoinTradeLobbyModalOpen}
              onStartTrade={onStartTrade}
            />
            <ReceiveTrade
              key="trade-receive"
              items={receiveItems}
              siteItemsError={siteItemsError}
              onRetrySiteItems={onRetrySiteItems}
            />
          </AnimatePresence>
        </motion.div>
      )}

      {/* Creator Progress Popover - Always present for logged-in users */}
      {isAuthenticated && <CreatorProgressPopover />}

      <CartReplacementModal />

      {/* Common modal for both views */}
      <JoinTradeLobbyModal
        isDrawerOpened={isJoinTradeLobbyModalOpen}
        onClose={onJoinTradeLobbyModalClose}
        onOpenChange={onJoinTradeLobbyModalOpen}
      />
    </div>
  );
}
