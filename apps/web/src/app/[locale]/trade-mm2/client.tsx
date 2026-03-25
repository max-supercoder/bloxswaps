"use client";
import { BotTradeStatus, Role } from "@bloxswaps/database";
import { addToast, useDisclosure } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";
import type { InventoryItem } from "@web/src/@types/api.responses";

import MobileStartTradeButton from "@web/src/components/trade/MobileStartTradeButton";
import TradeTabs from "@web/src/components/trade/MobileTradeTabs";
import CartModal from "@web/src/components/trade/modals/CartModal";
import CartReplacementModal from "@web/src/components/trade/modals/CartReplacementModal";
import JoinTradeLobbyModal from "@web/src/components/trade/modals/JoinTradeLobbyModal";
import TradeCancelledModal from "@web/src/components/trade/modals/TradeCancelledModal";
import TradeCompletedModal from "@web/src/components/trade/modals/TradeCompletedModal";
import CreatorProgressPopover from "@web/src/components/trade/referral/CreatorProgressPopover";
import { useActiveInventoryRequestQuery } from "@web/src/hooks/inventory/useActiveInventoryRequestQuery";
import { useInventoryRequestPolling } from "@web/src/hooks/inventory/useInventoryRequestPolling";
import { useItemQuantityUpdates } from "@web/src/hooks/inventory/useItemQuantityUpdates";
import { getCancellationCooldownRemainingFromHistory } from "@web/src/hooks/trade/cancellationCooldown";
import { useActiveTradeQuery } from "@web/src/hooks/trade/useActiveTradeQuery";
import { useCreateTrade } from "@web/src/hooks/trade/useTrade";
import { useTradePolling } from "@web/src/hooks/trade/useTradePolling";
import { useDeviceType } from "@web/src/hooks/util/useDeviceType";
import { apiService } from "@web/src/lib/api";
import { trades } from "@web/src/lib/api/trades";
import { useAuthStore } from "@web/src/stores/auth";
import { useCartStore } from "@web/src/stores/cart";
import { useInventoryStore } from "@web/src/stores/inventory";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useProductsStore } from "@web/src/stores/products";
import { useReferralStore } from "@web/src/stores/referral";
import { useTradeStore } from "@web/src/stores/trade";
import { isAxiosError } from "axios";
import { AnimatePresence, motion } from "framer-motion";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import TradePageLoader from "./_components/TradePageLoader";

const ReceiveTrade = dynamic(
  () => import("@web/src/components/trade/grids/ReceiveTrade"),
);

const SendTrade = dynamic(
  () => import("@web/src/components/trade/grids/SendTrade"),
);

const MidFilters = dynamic(
  () => import("@web/src/components/trade/filters/MidFilters"),
);
const EMPTY_ITEMS: InventoryItem[] = [];

export default function Client() {
  const t = useTranslations();
  const searchParams = useSearchParams();
  const refCode = searchParams.get("ref");
  const searchQuery = searchParams.get("search");

  const openReferralModal = useReferralStore((state) => state.openModal);

  const { isAuthenticated, openLoginModal, isInitialized, user } =
    useAuthStore();
  const { setSiteInventory, setUserInventory, userInventory } =
    useInventoryStore();
  const { setAllReceiveItems, setAllItems, allItems, allReceiveItems } =
    useProductsStore();
  const { startPolling: startTradePolling } = useTradePolling();
  const { startPolling: startInventoryRequestPolling } =
    useInventoryRequestPolling();

  const siteItemsQuery = useQuery({
    queryKey: ["trade-mm2", "site-items"],
    queryFn: () => apiService.inventory.getItems(),
    retry: 3,
    staleTime: 30_000,
  });

  const userInventoryQuery = useQuery({
    queryKey: ["user-inventory"],
    queryFn: () => apiService.inventory.get(),
    enabled: isInitialized && isAuthenticated,
    retry: 3,
  });

  const siteItems = useMemo(
    () => siteItemsQuery.data ?? EMPTY_ITEMS,
    [siteItemsQuery.data],
  );
  const fetchedUserInventory = useMemo(
    () => userInventoryQuery.data ?? EMPTY_ITEMS,
    [userInventoryQuery.data],
  );

  useActiveInventoryRequestQuery();
  useItemQuantityUpdates();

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
  }, [
    refCode,
    isAuthenticated,
    isInitialized,
    openReferralModal,
    openLoginModal,
  ]);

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

  const hideOutOfStock = useProductFiltersStore(
    (state) => state.hideOutOfStock,
  );

  useEffect(() => {
    setSiteInventory(siteItems);
    setAllItems(siteItems);
    setAllReceiveItems(
      siteItems
        .filter((item) => (hideOutOfStock ? item.availableQuantity > 0 : true))
        .filter((item) => item.currentPrices?.sellPrice),
    );
  }, [
    setAllItems,
    setAllReceiveItems,
    setSiteInventory,
    siteItems,
    hideOutOfStock,
  ]);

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
  const [cancelCooldownRemainingSeconds, setCancelCooldownRemainingSeconds] =
    useState<number | null>(null);
  const [cancelCooldownInitialSeconds, setCancelCooldownInitialSeconds] =
    useState<number | null>(null);

  useActiveTradeQuery();

  const deviceType = useDeviceType();
  const isMobileOrTablet = deviceType === "mobile" || deviceType === "tablet";
  const isDesktop = deviceType === "desktop";
  const isAdmin = user?.roles?.includes(Role.ADMIN) ?? false;

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      setUserInventory([]);
      return;
    }

    if (isAuthenticated) {
      setUserInventory(fetchedUserInventory);
    }
  }, [fetchedUserInventory, isAuthenticated, isInitialized, setUserInventory]);

  useEffect(() => {
    if (cancelCooldownRemainingSeconds == null) return;

    const countdownInterval = window.setInterval(() => {
      setCancelCooldownRemainingSeconds((current) => {
        if (current == null || current <= 1) return null;
        return current - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(countdownInterval);
    };
  }, [cancelCooldownRemainingSeconds]);

  useEffect(() => {
    if (cancelCooldownRemainingSeconds == null) {
      setCancelCooldownInitialSeconds(null);
    }
  }, [cancelCooldownRemainingSeconds]);

  useEffect(() => {
    if (!isInitialized) return;

    if (!isAuthenticated || isAdmin) {
      setCancelCooldownRemainingSeconds(null);
      setCancelCooldownInitialSeconds(null);
      return;
    }

    let ignore = false;

    const initializeCancelCooldown = async () => {
      try {
        const tradeHistory = await trades.getPastTrades();
        if (ignore) return;

        const cooldownRemaining =
          getCancellationCooldownRemainingFromHistory(tradeHistory);
        if (cooldownRemaining > 0) {
          setCancelCooldownInitialSeconds(cooldownRemaining);
          setCancelCooldownRemainingSeconds(cooldownRemaining);
          return;
        }

        setCancelCooldownInitialSeconds(null);
        setCancelCooldownRemainingSeconds(null);
      } catch (error) {
        if (ignore) return;
        console.error(
          "Failed to initialize trade cancellation cooldown",
          error,
        );
      }
    };

    initializeCancelCooldown();

    return () => {
      ignore = true;
    };
  }, [isAdmin, isAuthenticated, isInitialized]);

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
          .filter((item) =>
            hideOutOfStock ? item.availableQuantity > 0 : true,
          )
          .filter((item) => item.currentPrices?.sellPrice);

  const receiveItems = useMemo(
    () => currentReceiveItems,
    [currentReceiveItems],
  );

  const siteItemsError = siteItemsQuery.error ?? null;
  const userInventoryError = userInventoryQuery.error ?? null;
  const onRetrySiteItems = () => siteItemsQuery.refetch();
  const onRetryUserInventory = () => userInventoryQuery.refetch();

  const shouldShowInitialLoader =
    (siteItemsQuery.isPending || siteItemsQuery.isFetching) &&
    currentItems.length === 0;

  const { mutate: createTrade, isPending: isCreateTradeLoading } =
    useCreateTrade(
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
    if (cancelCooldownRemainingSeconds != null && !isAdmin) return;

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

  const handleCancelCooldownResolved = useCallback(
    (seconds: number) => {
      if (isAdmin) return;

      setCancelCooldownInitialSeconds(seconds);
      setCancelCooldownRemainingSeconds(seconds);
    },
    [isAdmin],
  );

  if (shouldShowInitialLoader) {
    return <TradePageLoader />;
  }

  return (
    <div className="w-full h-dvh relative overflow-hidden bg-[#080b12] flex flex-col">
      {/* Subtle accent ambient glow */}
      <div
        className="absolute inset-0 pointer-events-none z-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 40% at 50% 0%, rgba(234,56,77,0.04) 0%, transparent 70%)",
        }}
      />

      <div className="flex-1 min-h-0 relative">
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
            {!activeTrade && (
              <MobileStartTradeButton
                cancelCooldownInitialSeconds={cancelCooldownInitialSeconds}
                cancelCooldownRemainingSeconds={cancelCooldownRemainingSeconds}
                openCartModal={onCartModalOpen}
              />
            )}
            {isCartModalOpen && (
              <CartModal
                cancelCooldownInitialSeconds={cancelCooldownInitialSeconds}
                cancelCooldownRemainingSeconds={cancelCooldownRemainingSeconds}
                isOpen={isCartModalOpen}
                onClose={onCartModalClose}
                onOpenChange={onCartModalOpen}
                onStartTrade={onStartTrade}
              />
            )}
          </div>
        )}
        {isDesktop && (
          // Desktop View
          <motion.div className="grid grid-cols-[1fr_260px_1fr] gap-2 justify-center h-full px-3">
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
                cancelCooldownInitialSeconds={cancelCooldownInitialSeconds}
                cancelCooldownRemainingSeconds={cancelCooldownRemainingSeconds}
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
      </div>

      {/* Creator Progress Popover - Always present for logged-in users */}
      {isAuthenticated && <CreatorProgressPopover />}

      <CartReplacementModal />

      {/* Common modal for both views */}
      <JoinTradeLobbyModal
        isDrawerOpened={isJoinTradeLobbyModalOpen}
        onCancelCooldownResolved={handleCancelCooldownResolved}
        onClose={onJoinTradeLobbyModalClose}
        onOpenChange={onJoinTradeLobbyModalOpen}
      />

      {/* Post-trade result modals */}
      <TradeCompletedModal />
      <TradeCancelledModal />
    </div>
  );
}
