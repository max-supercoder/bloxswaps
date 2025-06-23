import { TradeBotResponseDto } from '@bloxswaps/dto';
import { create } from 'zustand';
import { BotResponse } from '../@types/api.responses';

// State
interface TradeState {
  activeTrade: TradeBotResponseDto | null;
  activeBot: BotResponse | null;
}

// Actions
interface TradeActions {
  setActiveTrade: (trade: TradeBotResponseDto | null) => void;
  setActiveBot: (bot: BotResponse | null) => void;
  clearActiveTrade: () => void;
}

export const useTradeStore = create<TradeState & TradeActions>((set) => ({
  // Initial State
  activeTrade: null,
  activeBot: null,

  // Actions
  setActiveTrade: (trade) => {
    set({ activeTrade: trade });
  },
  setActiveBot: (bot) => {
    set({ activeBot: bot });
  },
  clearActiveTrade: () => {
    set({ activeTrade: null, activeBot: null });
  },
}));
