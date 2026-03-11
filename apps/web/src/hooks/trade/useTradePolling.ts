import {
  BotTradeStatus,
  TradeCancelReason,
  TradeStatus,
} from "@bloxswaps/database";
import type { TradeResponseDto } from "@bloxswaps/dto";
import { addToast } from "@heroui/react";
import { useCallback, useEffect, useRef } from "react";
import { getItems } from "../../app/actions";
import { apiService } from "../../lib/api";
import { useCartStore } from "../../stores/cart";
import { useInventoryStore } from "../../stores/inventory";
import { useProductsStore } from "../../stores/products";
import { useTradeStore } from "../../stores/trade";
import {
  type TradeResultType,
  useTradeResultStore,
} from "../../stores/tradeResult";
import { useFetchUserInventory } from "../inventory/useInventory";
import { useUserBalance } from "../user/useUserBalance";

export const useTradePolling = () => {
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const activeTradeIdRef = useRef<string | null>(null);
  const pollTradeStatusRef = useRef<(() => Promise<void>) | null>(null);
  const { setUserInventory } = useInventoryStore();
  const { setAllReceiveItems, setAllItems } = useProductsStore();
  const { clearSelectedSendItems, clearSelectedReceiveItems } = useCartStore();
  const { fetchUserInventory } = useFetchUserInventory(); // Renamed for clarity
  const { activeTrade, setActiveTrade, setCurrentStep } = useTradeStore();

  useEffect(() => {
    activeTradeIdRef.current = activeTrade?.id ?? null;
  }, [activeTrade?.id]);

  // Function to stop polling - memoized
  const stopPolling = useCallback(() => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
      // console.log('Trade polling stopped.'); // Uncomment for debugging
    }
  }, []); // No dependencies

  // Combined function to fetch and update inventories - memoized
  const updateInventories = useCallback(async () => {
    try {
      // Fetch user inventory first
      const userInventoryPromise = fetchUserInventory();
      // Fetch site inventory concurrently
      const siteInventoryPromise = getItems();

      const [userInventoryResponse, siteInventoryResponse] = await Promise.all([
        userInventoryPromise,
        siteInventoryPromise,
      ]);

      if (userInventoryResponse.data) {
        setUserInventory(userInventoryResponse.data);
      } else {
        console.warn("No data received from user inventory refetch.");
      }

      setAllItems(siteInventoryResponse);
      // Optimization: Filter only once
      setAllReceiveItems(
        siteInventoryResponse.filter(
          (item) => item.availableQuantity > 0 && item.currentPrices.sellPrice,
        ),
      );
    } catch (error) {
      console.error("Failed to update inventories:", error);
    }
  }, [fetchUserInventory, setUserInventory, setAllItems, setAllReceiveItems]);

  // Use the custom hook for updating user balance
  const { updateUserBalance } = useUserBalance();

  // Function to handle final trade states (Completed, Cancelled) - memoized
  const handleTradeEnd = useCallback(
    async (tradeData: TradeResponseDto, resultType: TradeResultType) => {
      stopPolling();

      // Show result modal (skip for user-initiated cancellations)
      if (
        !(
          resultType === TradeStatus.CANCELLED &&
          tradeData.cancelReason === TradeCancelReason.USER_CANCELLED
        )
      ) {
        useTradeResultStore.getState().setTradeResult(tradeData, resultType);
      }

      // Clear selections
      clearSelectedSendItems();
      clearSelectedReceiveItems();

      // Clear active trade state
      setActiveTrade(null);
      setCurrentStep(null);

      // Update inventories and balance
      try {
        await updateInventories();

        if (resultType === TradeStatus.COMPLETED) {
          await updateUserBalance();
        }
      } catch (error) {
        console.error("Error during post-trade updates:", error);
        addToast({
          title: "Update Error",
          description: "Failed to update inventory or balance after trade.",
          color: "danger",
        });
      }
    },
    [
      stopPolling,
      clearSelectedSendItems,
      clearSelectedReceiveItems,
      setActiveTrade,
      setCurrentStep,
      updateInventories,
      updateUserBalance,
    ],
  );

  // Function to poll trade status - memoized
  const pollTradeStatus = useCallback(async () => {
    const tradeId = activeTradeIdRef.current;

    if (!tradeId) {
      stopPolling();
      return;
    }

    try {
      const tradeData = await apiService.trades.getById(tradeId);

      // After the async fetch, re-check whether this trade is still the active one.
      // If clearActiveTrade() was called while we were waiting (e.g. manual cancel),
      // bail out to avoid re-setting state and showing duplicate toasts / modal flicker.
      // Check the store directly since the ref update via useEffect may lag behind.
      const currentStoreTradeId =
        useTradeStore.getState().activeTrade?.id ?? null;
      if (currentStoreTradeId !== tradeId) {
        stopPolling();
        return;
      }

      if (!tradeData) {
        console.error(`Trade data not found for tradeId: ${tradeId}.`);
        return;
      }

      // Check terminal states BEFORE calling setActiveTrade. Previously,
      // setActiveTrade(tradeData) ran first which briefly restored a
      // cancelled trade into the store (null → tradeId). handleTradeEnd
      // then cleared it (tradeId → null), and the activeTrade?.id change
      // restarted the polling effect — causing an infinite loop of toasts
      // and modal flicker.
      switch (tradeData.status) {
        case TradeStatus.COMPLETED:
          return await handleTradeEnd(tradeData, TradeStatus.COMPLETED);
        case TradeStatus.CANCELLED:
          return await handleTradeEnd(tradeData, TradeStatus.CANCELLED);
        case TradeStatus.PARTIALLY_COMPLETED:
          return await handleTradeEnd(
            tradeData,
            TradeStatus.PARTIALLY_COMPLETED,
          );
        default:
          break;
      }

      setActiveTrade(tradeData);

      const sortedBotTrades = [...(tradeData.botTrades ?? [])].sort(
        (a, b) => a.executionOrder - b.executionOrder,
      );

      const activeBotTrade =
        sortedBotTrades.find(
          (step) => step.status === BotTradeStatus.IN_PROGRESS,
        ) ?? null;

      setCurrentStep(activeBotTrade ?? null);
    } catch (error) {
      console.error(`Failed to poll trade status for ${tradeId}:`, error);
    }
  }, [handleTradeEnd, setActiveTrade, setCurrentStep, stopPolling]);

  pollTradeStatusRef.current = pollTradeStatus;

  // Effect to manage polling lifecycle
  useEffect(() => {
    const tradeId = activeTrade?.id;

    if (!tradeId) {
      stopPolling();
      return;
    }

    activeTradeIdRef.current = tradeId;

    if (pollingIntervalRef.current) {
      return;
    }

    const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
    const pollingInterval = isMobile ? 15000 : 5000;

    const tick = () => {
      pollTradeStatusRef.current?.();
    };

    pollTradeStatusRef.current?.();

    pollingIntervalRef.current = setInterval(tick, pollingInterval);

    return () => {
      stopPolling();
    };
  }, [activeTrade?.id, stopPolling]);

  // Define the startPolling function using useCallback
  const startPolling = useCallback(() => {
    const trade = useTradeStore.getState().activeTrade;
    const tradeId = trade?.id;

    if (!tradeId || pollingIntervalRef.current) {
      return;
    }

    activeTradeIdRef.current = tradeId;
    pollTradeStatusRef.current?.();
  }, []);

  return {
    startPolling, // Return the memoized startPolling
    stopPolling, // Return the memoized stopPolling
  };
};
