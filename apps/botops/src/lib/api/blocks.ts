import type { Bot } from "@bloxswaps/database";
import type { Blocklist, BlockResult } from "@botops/src/types/block";
import type { LobbyPlayer } from "@botops/src/types/lobby-player";
import { api, handleError } from "./instance";

const path = (botId: Bot["id"]) => `/bots/${encodeURIComponent(botId)}/blocks`;

export const blocks = {
  list: async (botId: Bot["id"]) => {
    try {
      const { data } = await api.get<ApiResponse<Blocklist>>(path(botId));
      return data.data;
    } catch (error) {
      throw handleError(error, "Failed to read this bot's blocklist");
    }
  },

  block: async (botId: Bot["id"], userId: LobbyPlayer["userId"]) => {
    try {
      const { data } = await api.post<ApiResponse<BlockResult>>(path(botId), {
        userId,
      });
      return data.data;
    } catch (error) {
      throw handleError(error, "Failed to send the block");
    }
  },

  unblock: async (botId: Bot["id"], userId: LobbyPlayer["userId"]) => {
    try {
      const { data } = await api.delete<ApiResponse<BlockResult>>(path(botId), {
        data: { userId },
      });
      return data.data;
    } catch (error) {
      throw handleError(error, "Failed to send the unblock");
    }
  },
};
