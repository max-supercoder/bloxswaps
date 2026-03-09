import type { TradeStatus } from "@bloxswaps/database";
import type { TradeResponseDto } from "@bloxswaps/dto";
import { create } from "zustand";

export type TradeResultType = Extract<TradeStatus, "COMPLETED" | "CANCELLED" | "PARTIALLY_COMPLETED">;

interface TradeResultState {
  endedTrade: TradeResponseDto | null;
  resultType: TradeResultType | null;
}

interface TradeResultActions {
  setTradeResult: (trade: TradeResponseDto, type: TradeResultType) => void;
  clearTradeResult: () => void;
}

export const useTradeResultStore = create<TradeResultState & TradeResultActions>(
  (set) => ({
    endedTrade: null,
    resultType: null,
    setTradeResult: (trade, type) => set({ endedTrade: trade, resultType: type }),
    clearTradeResult: () => set({ endedTrade: null, resultType: null }),
  }),
);
