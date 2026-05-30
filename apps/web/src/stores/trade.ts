import {
  BotTradeStatus,
  TradeCancelReason,
  TradeStatus,
} from "@bloxswaps/database";
import type { BotTradeResponseDto, TradeResponseDto } from "@bloxswaps/dto";
import { toast } from "@heroui/react";
import { getItems } from "@web/src/app/actions";
import { apiService } from "@web/src/lib/api";
import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import { useAuthStore } from "./auth";
import { useCartStore } from "./cart";
import { useInventoryStore } from "./inventory";
import { useProductsStore } from "./products";
import { type TradeResultType, useTradeResultStore } from "./tradeResult";

// State
interface TradeState {
  activeTrade: TradeResponseDto | null;
  currentStep: BotTradeResponseDto | null;
}

// Actions
interface TradeActions {
  setActiveTrade: (trade: TradeResponseDto | null) => void;
  setCurrentStep: (step: BotTradeResponseDto | null) => void;
  clearActiveTrade: () => void;
  applyTradeUpdate: (trade: TradeResponseDto) => Promise<void>;
}

// Refresh user + site inventories after a trade ends. Touches only other
// stores + the API, so it lives outside the trade store action.
async function refreshInventoriesAfterTrade() {
  try {
    const [userInventory, siteInventory] = await Promise.all([
      apiService.inventory.get(),
      getItems(),
    ]);

    useInventoryStore.getState().setUserInventory(userInventory);

    const products = useProductsStore.getState();
    products.setAllItems(siteInventory);
    products.setAllReceiveItems(
      siteInventory.filter(
        (item) =>
          item.appAvailableQuantity > 0 && item.currentPrices?.sellPrice,
      ),
    );
  } catch (error) {
    console.error("Failed to update inventories:", error);
  }
}

export const useTradeStore = create<TradeState & TradeActions>()(
  subscribeWithSelector((set, get) => ({
    // Initial State
    activeTrade: null,
    currentStep: null,
    // Actions
    setActiveTrade: (trade) => {
      set({ activeTrade: trade });
    },
    setCurrentStep: (step) => {
      set({ currentStep: step });
    },
    clearActiveTrade: () => {
      set({ activeTrade: null, currentStep: null });
    },

    applyTradeUpdate: async (tradeData) => {
      // Re-check whether this trade is still the active one. If it was cleared
      // while the message was in flight (e.g. manual cancel), bail out to avoid
      // re-setting state and showing duplicate toasts / modal flicker.
      if (get().activeTrade?.id !== tradeData.id) return;

      const endTrade = async (resultType: TradeResultType) => {
        // Show result modal (skip user-initiated cancellations).
        if (
          !(
            resultType === TradeStatus.CANCELLED &&
            tradeData.cancelReason === TradeCancelReason.USER_CANCELLED
          )
        ) {
          useTradeResultStore.getState().setTradeResult(tradeData, resultType);
        }

        const cart = useCartStore.getState();
        cart.clearSelectedSendItems();
        cart.clearSelectedReceiveItems();

        // Clearing the active trade flips activeTrade?.id → null, which the
        // realtime subscription uses to disconnect the SSE stream.
        set({ activeTrade: null, currentStep: null });

        try {
          await refreshInventoriesAfterTrade();
          if (resultType === TradeStatus.COMPLETED) {
            await useAuthStore.getState().refreshBalance();
          }
        } catch (error) {
          console.error("Error during post-trade updates:", error);
          toast.danger("Update Error", {
            description: "Failed to update inventory or balance after trade.",
          });
        }
      };

      // Check terminal states BEFORE setActiveTrade — otherwise a cancelled
      // trade is briefly restored into the store (null → id) and endTrade then
      // clears it (id → null), restarting the lifecycle and looping toasts.
      switch (tradeData.status) {
        case TradeStatus.COMPLETED:
          return endTrade(TradeStatus.COMPLETED);
        case TradeStatus.CANCELLED:
          return endTrade(TradeStatus.CANCELLED);
        case TradeStatus.PARTIALLY_COMPLETED:
          return endTrade(TradeStatus.PARTIALLY_COMPLETED);
        default:
          break;
      }

      set({ activeTrade: tradeData });

      const sortedBotTrades = [...(tradeData.botTrades ?? [])].sort(
        (a, b) => a.executionOrder - b.executionOrder,
      );
      const activeBotTrade =
        sortedBotTrades.find(
          (step) => step.status === BotTradeStatus.IN_PROGRESS,
        ) ?? null;

      set({ currentStep: activeBotTrade });
    },
  })),
);
