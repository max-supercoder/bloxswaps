import type { BotTradeResponseDto, TradeResponseDto } from "@bloxswaps/dto";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getLocalStorage } from "./storage";

interface TradeState {
  activeTrade: TradeResponseDto | null;
  currentStep: BotTradeResponseDto | null;
  cancelCooldownExpiresAt: string | null;
  cancelCooldownInitialSeconds: number | null;
}

interface TradeActions {
  setActiveTrade: (trade: TradeResponseDto | null) => void;
  setCurrentStep: (step: BotTradeResponseDto | null) => void;
  clearActiveTrade: () => void;
  setCancelCooldown: (expiresAt: Date | null) => void;
  clearCancelCooldown: () => void;
}

export const useTradeStore = create<TradeState & TradeActions>()(
  persist(
    (set) => ({
      activeTrade: null,
      currentStep: null,
      cancelCooldownExpiresAt: null,
      cancelCooldownInitialSeconds: null,

      setActiveTrade: (trade) => {
        set({ activeTrade: trade });
      },
      setCurrentStep: (step) => {
        set({ currentStep: step });
      },
      clearActiveTrade: () => {
        set({ activeTrade: null, currentStep: null });
      },
      setCancelCooldown: (expiresAt) => {
        if (!expiresAt) {
          set({
            cancelCooldownExpiresAt: null,
            cancelCooldownInitialSeconds: null,
          });
          return;
        }
        const initialSeconds = Math.max(
          0,
          Math.floor((expiresAt.getTime() - Date.now()) / 1000),
        );
        if (initialSeconds <= 0) {
          set({
            cancelCooldownExpiresAt: null,
            cancelCooldownInitialSeconds: null,
          });
          return;
        }
        set({
          cancelCooldownExpiresAt: expiresAt.toISOString(),
          cancelCooldownInitialSeconds: initialSeconds,
        });
      },
      clearCancelCooldown: () => {
        set({
          cancelCooldownExpiresAt: null,
          cancelCooldownInitialSeconds: null,
        });
      },
    }),
    {
      name: "trade",
      storage: createJSONStorage(getLocalStorage),
      partialize: ({
        cancelCooldownExpiresAt,
        cancelCooldownInitialSeconds,
      }) => ({
        cancelCooldownExpiresAt,
        cancelCooldownInitialSeconds,
      }),
    },
  ),
);
