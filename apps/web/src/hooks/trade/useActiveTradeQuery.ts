import { BotTradeStatus, TradeRole } from "@bloxswaps/database";
import type { BotTradeResponseDto } from "@bloxswaps/dto";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";

import { apiService } from "../../lib/api";
import { useAuthStore } from "../../stores/auth";
import {
  type SelectableReceiveItem,
  type SelectableSendItem,
  useCartStore,
} from "../../stores/cart";
import { useInventoryStore } from "../../stores/inventory";
import { useProductsStore } from "../../stores/products";
import { useTradeStore } from "../../stores/trade";

export const useActiveTradeQuery = () => {
  const { isAuthenticated } = useAuthStore();
  const { setActiveTrade, setCurrentStep } = useTradeStore();
  const allItems = useProductsStore((state) => state.allItems);
  const userInventory = useInventoryStore((state) => state.userInventory);
  const setSelectedReceiveItems = useCartStore(
    (state) => state.setSelectedReceiveItems,
  );
  const setSelectedSendItems = useCartStore(
    (state) => state.setSelectedSendItems,
  );

  const parseTradeItems = useCallback(
    (items: BotTradeResponseDto["items"]) => {
      if (!items || items.length === 0) {
        return { sendItems: [], receiveItems: [] };
      }
      const catalogById = new Map(allItems.map((item) => [item.id, item]));
      const ownedById = new Map(
        userInventory.map((item) => [item.id, item.userQuantity]),
      );

      const sendItems: SelectableSendItem[] = [];
      const receiveItems: SelectableReceiveItem[] = [];
      for (const item of items) {
        const details = catalogById.get(item.itemDetailsId);
        if (!details) continue;
        if (item.tradeRole === TradeRole.USER) {
          const userQuantity = ownedById.get(item.itemDetailsId);
          const cap =
            userQuantity !== undefined
              ? Math.min(userQuantity, details.userAvailableQuantity)
              : details.userAvailableQuantity;
          sendItems.push({
            ...details,
            userQuantity,
            selectedQuantity: item.quantity,
            maxQuantity: cap,
          });
        } else {
          receiveItems.push({
            ...details,
            selectedQuantity: item.quantity,
            maxQuantity: details.appAvailableQuantity,
          });
        }
      }
      return { sendItems, receiveItems };
    },
    [allItems, userInventory],
  );

  // This query only recovers an active trade on page load.
  // After that, trade state is pushed via the realtime SSE stream.
  const queryResult = useQuery({
    queryKey: ["activeTrade"],
    queryFn: () => apiService.trades.getActive(),
    enabled: isAuthenticated,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  // Guard: only hydrate once per mount. Without this, dependency changes
  // (e.g. parseTradeItems updating after inventory refresh) re-run the
  // effect, see activeTrade is null (just cleared by cancel/complete),
  // and restore the stale cached trade — causing an infinite loop.
  const hasHydrated = useRef(false);

  useEffect(() => {
    const data = queryResult.data;
    if (!data || hasHydrated.current) return;

    const existing = useTradeStore.getState().activeTrade;
    if (existing) {
      hasHydrated.current = true;
      return;
    }

    const botTrades = data.botTrades;
    const { sendItems, receiveItems } = parseTradeItems(
      botTrades.flatMap((bt) => bt.items),
    );
    setSelectedSendItems(sendItems);
    setSelectedReceiveItems(receiveItems);
    hasHydrated.current = true;
    setActiveTrade(data);
    const currentStep = botTrades
      .filter((bt) => bt.status === BotTradeStatus.IN_PROGRESS)
      .sort((a, b) => a.executionOrder - b.executionOrder)
      .at(0);

    setCurrentStep(currentStep ?? null);
  }, [
    parseTradeItems,
    queryResult.data,
    setActiveTrade,
    setCurrentStep,
    setSelectedReceiveItems,
    setSelectedSendItems,
  ]);

  return queryResult;
};
