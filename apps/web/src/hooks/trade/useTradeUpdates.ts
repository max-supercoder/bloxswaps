import {
  BotTradeStatus,
  TradeCancelReason,
  TradeStatus,
} from "@bloxswaps/database";
import type { TradeResponseDto } from "@bloxswaps/dto";
import { toast } from "@heroui/react";
import env from "@web/env.mts";
import { useCallback, useEffect, useRef } from "react";
import { getItems } from "../../app/actions";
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

const RECONNECT_DELAY_MS = 3000;

export const useTradeUpdates = () => {
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const handleUpdateRef = useRef<
    ((tradeData: TradeResponseDto) => Promise<void>) | null
  >(null);

  const { setUserInventory } = useInventoryStore();
  const { setAllReceiveItems, setAllItems } = useProductsStore();
  const { clearSelectedSendItems, clearSelectedReceiveItems } = useCartStore();
  const { fetchUserInventory } = useFetchUserInventory(); // Renamed for clarity
  const { activeTrade, setActiveTrade, setCurrentStep } = useTradeStore();

  // Use the custom hook for updating user balance
  const { updateUserBalance } = useUserBalance();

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
          (item) =>
            item.appAvailableQuantity > 0 && item.currentPrices?.sellPrice,
        ),
      );
    } catch (error) {
      console.error("Failed to update inventories:", error);
    }
  }, [fetchUserInventory, setUserInventory, setAllItems, setAllReceiveItems]);

  const closeConnection = useCallback(() => {
    eventSourceRef.current?.close();
    eventSourceRef.current = null;
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
  }, []);

  // Function to handle final trade states (Completed, Cancelled) - memoized
  const handleTradeEnd = useCallback(
    async (tradeData: TradeResponseDto, resultType: TradeResultType) => {
      closeConnection();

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
        toast.danger("Update Error", {
          description: "Failed to update inventory or balance after trade.",
        });
      }
    },
    [
      closeConnection,
      clearSelectedSendItems,
      clearSelectedReceiveItems,
      setActiveTrade,
      setCurrentStep,
      updateInventories,
      updateUserBalance,
    ],
  );

  // Function to apply an inbound trade snapshot - memoized
  const handleUpdate = useCallback(
    async (tradeData: TradeResponseDto) => {
      // After the async event arrives, re-check whether this trade is still
      // the active one. If clearActiveTrade() was called while the message was
      // in flight (e.g. manual cancel), bail out to avoid re-setting state and
      // showing duplicate toasts / modal flicker. Check the store directly
      // since refs updated via useEffect can lag behind a fresh emission.
      const currentStoreTradeId =
        useTradeStore.getState().activeTrade?.id ?? null;
      if (currentStoreTradeId !== tradeData.id) return;

      // Check terminal states BEFORE calling setActiveTrade. Previously,
      // setActiveTrade(tradeData) ran first which briefly restored a
      // cancelled trade into the store (null → tradeId). handleTradeEnd
      // then cleared it (tradeId → null), and the activeTrade?.id change
      // restarted the lifecycle effect — causing an infinite loop of toasts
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
    },
    [handleTradeEnd, setActiveTrade, setCurrentStep],
  );

  // Keep a fresh ref so the connect effect doesn't tear down and reconnect
  // every time a handler closure is recreated.
  handleUpdateRef.current = handleUpdate;

  // Effect to manage SSE connection lifecycle
  useEffect(() => {
    const tradeId = activeTrade?.id;

    if (!tradeId) {
      closeConnection();
      return;
    }

    let cancelled = false;

    const connect = () => {
      if (cancelled) return;
      const url = `${env.NEXT_PUBLIC_API_BASE_URI}/trades/${tradeId}/updates`;
      const es = new EventSource(url, { withCredentials: true });
      eventSourceRef.current = es;

      // Server replays current state on connect, then streams every
      // status mutation as a fresh TradeResponseDto snapshot.
      es.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed?.data?.type === "ping") return; // keepalive, not a trade
          const payload: TradeResponseDto = parsed.data ?? parsed;
          handleUpdateRef.current?.(payload);
        } catch (error) {
          console.error("Failed to parse trade update:", error);
        }
      };

      es.onerror = () => {
        es.close();
        eventSourceRef.current = null;
        if (cancelled) return;
        reconnectTimeoutRef.current = setTimeout(connect, RECONNECT_DELAY_MS);
      };
    };

    connect();

    return () => {
      cancelled = true;
      closeConnection();
    };
  }, [activeTrade?.id, closeConnection]);

  // Backwards-compatible API for callers that previously triggered polling
  // explicitly. The EventSource is now driven by `activeTrade?.id` so these
  // are no-ops; kept to avoid a wider refactor of call sites.
  const startPolling = useCallback(() => {}, []);
  const stopPolling = closeConnection;

  return {
    startPolling, // Return the memoized startPolling
    stopPolling, // Return the memoized stopPolling
  };
};
