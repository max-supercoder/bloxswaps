import { TradeRole } from '@packages/database/index';
import { create } from 'zustand';
import { BotResponse, TradeWithBotResponse, TradeWithItems } from '../@types/api.responses';
import { getActiveTrade } from '../lib/api';
import { fetchRobloxAvatar } from '../utils/roblox';
import { useAuthStore } from './auth';
import { useProductsStore } from './products';

interface TradeStore {
  activeTrade: TradeWithItems | null;
  activeBot: BotResponse | null;
  fetchActiveTrade: () => Promise<void>;
  setActiveTrade: (trade: TradeWithBotResponse | null) => void;
  setActiveBot: (bot: BotResponse | null) => Promise<void>;
}

export const useTradeStore = create<TradeStore>((set) => ({
  // initial state
  activeTrade: null,
  activeBot: null,
  // actions
  setActiveTrade: (trade) => {
    console.log({ trade });
    const receiveItems = trade?.trade?.items
      .filter((item) => item.tradeRole === TradeRole.RECEIVE)
      .map((item) => ({
        ...item,
        maxQuantity: item.quantity,
        itemDetails: item.itemDetails,
        id: String(item.id),
      }));
    const sendItems = trade?.trade?.items
      .filter((item) => item.tradeRole === TradeRole.GIVE)
      .map((item) => ({
        ...item,
        maxQuantity: item.quantity,
        id: String(item.id),
      }));

    const productsStore = useProductsStore.getState();
    productsStore.setSelectedReceiveItems(receiveItems || []);
    productsStore.setSelectedSendItems(sendItems || []);

    set({ activeTrade: trade?.trade, activeBot: trade?.bot });
  },
  setActiveBot: async (bot) => {
    // Ensure we have the bot data including username and avatar
    if (bot && !bot.avatar) {
      // Just set it for now, avatar will be populated asynchronously
      set({ activeBot: bot });

      // Fetch avatar asynchronously with try/catch
      try {
        const avatar = await fetchRobloxAvatar(bot.id);

        set((state) => ({
          activeBot: state.activeBot
            ? {
                ...state.activeBot,
                avatar,
              }
            : null,
        }));
      } catch (error) {
        console.error('Failed to fetch avatar', error);
      }
    } else {
      set({ activeBot: bot });
    }
  },
  fetchActiveTrade: async () => {
    try {
      if (useAuthStore.getState().isAuthenticated) {
        const response = await getActiveTrade();
        if (response) {
          set({
            activeTrade: response.trade,
            activeBot: response.bot,
          });
        } else {
          set({ activeTrade: null, activeBot: null });
        }
      }
    } catch (error) {
      console.error('Failed to fetch active trade', error);
    }
  },
}));

// fetch the active trade
useTradeStore.getState().fetchActiveTrade();
