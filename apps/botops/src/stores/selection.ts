import type { Bot } from "@bloxswaps/database";
import { create } from "zustand";

interface SelectionState {
  selectedBotIds: Set<Bot["id"]>;
}

interface SelectionActions {
  toggle: (botId: Bot["id"]) => void;
  clear: () => void;
}

export const useSelectionStore = create<SelectionState & SelectionActions>(
  (set) => ({
    selectedBotIds: new Set<Bot["id"]>(),

    toggle: (botId) =>
      set((state) => {
        // A fresh Set every time — Zustand compares by reference, so mutating in place never re-renders
        const selectedBotIds = new Set(state.selectedBotIds);
        if (!selectedBotIds.delete(botId)) selectedBotIds.add(botId);
        return { selectedBotIds };
      }),
    clear: () => set({ selectedBotIds: new Set<Bot["id"]>() }),
  }),
);
