import type { Bot } from "@bloxswaps/database";
import type { LiveTrade } from "@botops/src/types/live-trade";
import { api, handleError } from "./instance";

export const liveTrade = {
  read: async (botId: Bot["id"]) => {
    try {
      const { data } = await api.get<ApiResponse<LiveTrade | null>>(
        `/bots/${encodeURIComponent(botId)}/trade`,
      );
      return data.data;
    } catch (error) {
      throw handleError(error, "Failed to read this bot's live trade");
    }
  },
};
