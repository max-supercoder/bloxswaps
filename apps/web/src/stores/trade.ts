import type { BotTradeResponseDto, TradeResponseDto } from '@bloxswaps/dto';
import { create } from 'zustand';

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
}

export const useTradeStore = create<TradeState & TradeActions>((set) => ({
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
}));
