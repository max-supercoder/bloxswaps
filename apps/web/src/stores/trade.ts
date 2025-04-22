import { TradeRole } from '@bloxswaps/database';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { BotResponse, TradeResponse } from '../@types/api.responses';
import { getActiveTrade } from '../lib/api';
import { useAuthStore } from './auth';
import { SelectableItem, useProductsStore } from './products';

interface ActiveTradeItem extends SelectableItem {
  tradeRole: TradeRole;
}

interface TradeWithItems extends TradeResponse {
  items: ActiveTradeItem[];
}

interface TradeStore {
  activeTrade: TradeWithItems | null;
  activeBot: BotResponse | null;
  fetchActiveTrade: () => Promise<void>;
  setActiveTrade: (trade: TradeWithItems | null) => void;
  setActiveBot: (bot: BotResponse | null) => Promise<void>;
  parseTradeItems: (trade: TradeResponse) => ActiveTradeItem[];
}

export const useTradeStore = create<TradeStore>()(
  persist(
    (set, get) => ({
      // initial state
      activeTrade: null,
      activeBot: null,
      // actions
      setActiveTrade: (trade) => {
        // The 'trade' object already contains items as ItemResponseDto[] (via InventoryItem alias).
        // The previous mapping logic was redundant and incorrect.
        set({ activeTrade: trade }); // Only set the active trade
      },
      setActiveBot: async (bot) => {
        if (bot) {
          set({ activeBot: bot });
        } else {
          set({ activeBot: bot });
        }
      },
      parseTradeItems: (trade: TradeResponse): ActiveTradeItem[] => {
        if (!trade.trade.items) return [];
        const { allItems } = useProductsStore.getState();

        const items = trade.trade.items;

        // Map trade items to SelectableItem structure
        const selectableItems = items
          .map((item) => {
            const itemDetails = allItems.find((i) => i.id === item.itemDetailsId);
            if (!itemDetails) {
              return undefined; // Skip if base item details not found
            }
            // Create SelectableItem: spread base details, add trade-specific quantities
            return {
              ...itemDetails, // Spread properties from ItemResponseDto
              selectedQuantity: item.quantity, // Quantity from the trade
              maxQuantity: itemDetails.userQuantity || itemDetails.availableQuantity, // Max quantity in this trade context
              tradeRole: item.tradeRole,
            };
          })
          .filter((item): item is ActiveTradeItem => !!item); // Filter out undefined items

        return selectableItems;
      },
      fetchActiveTrade: async () => {
        try {
          if (useAuthStore.getState().isAuthenticated) {
            const response = await getActiveTrade();
            if (response) {
              const tradeItems = get().parseTradeItems(response);

              // set the cart items
              useProductsStore
                .getState()
                .setSelectedSendItems(
                  tradeItems.filter((item) => item.tradeRole === TradeRole.GIVE)
                );
              useProductsStore
                .getState()
                .setSelectedReceiveItems(
                  tradeItems.filter((item) => item.tradeRole === TradeRole.RECEIVE)
                );
              set({
                activeTrade: {
                  trade: response.trade,
                  bot: response.bot,
                  items: tradeItems,
                },
                activeBot: response.bot,
              });
            } else {
              set({ activeTrade: null, activeBot: null });
            }
          }
        } catch (error) {
          // Silently failure
          // console.error('Failed to fetch active trade', error);
        }
      },
    }),
    {
      name: 'trade',
    }
  )
);

// fetch the active trade
useTradeStore.getState().fetchActiveTrade();
