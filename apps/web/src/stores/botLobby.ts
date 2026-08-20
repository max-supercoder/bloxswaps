import type { Bot } from "@bloxswaps/database";
import type { BotLobbyResponseDto } from "@bloxswaps/dto";
import { create } from "zustand";

interface BotLobbyState {
  counts: Record<Bot["id"], BotLobbyResponseDto["playerCount"]>;
}

interface BotLobbyActions {
  applyLobbyUpdate: (update: BotLobbyResponseDto) => void;
  clear: () => void;
}

export const useBotLobbyStore = create<BotLobbyState & BotLobbyActions>(
  (set) => ({
    counts: {},
    // A live count is always ≥1 (the bot holds a seat), so 0 means the lobby is
    // gone — drop the entry and let the UI fall back to its placeholder.
    applyLobbyUpdate: ({ botId, playerCount }) =>
      set((state) => {
        if (playerCount > 0)
          return { counts: { ...state.counts, [botId]: playerCount } };
        const { [botId]: _, ...counts } = state.counts;
        return { counts };
      }),
    clear: () => set({ counts: {} }),
  }),
);
