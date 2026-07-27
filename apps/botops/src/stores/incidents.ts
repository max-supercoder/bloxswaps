import type { Bot } from "@bloxswaps/database";
import { create } from "zustand";
import type { BotStatus } from "../types/bot-status";

interface IncidentsState {
  // The status each bot was acknowledged at. There is no incident record in the read model yet, so
  // acknowledgement is per-operator UI state and dies with the tab.
  acknowledged: Map<Bot["id"], BotStatus>;
}

interface IncidentsActions {
  acknowledge: (botId: Bot["id"], status: BotStatus) => void;
}

export const useIncidentsStore = create<IncidentsState & IncidentsActions>(
  (set) => ({
    acknowledged: new Map<Bot["id"], BotStatus>(),

    // Keyed by the status it was acknowledged at, so a bot that changes state comes back on its own
    acknowledge: (botId, status) =>
      set((state) => {
        // A fresh Map every time — Zustand compares by reference, so mutating in place never renders
        const acknowledged = new Map(state.acknowledged);
        acknowledged.set(botId, status);
        return { acknowledged };
      }),
  }),
);
