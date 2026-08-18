import type { Bot } from "@bloxswaps/database";
import type { BotInventory } from "@botops/src/types/bot-inventory";
import { api, handleError } from "./instance";

export const inventory = {
  read: async (botId: Bot["id"]) => {
    try {
      const { data } = await api.get<ApiResponse<BotInventory>>(
        `/bots/${encodeURIComponent(botId)}/inventory`,
      );
      return data.data;
    } catch (error) {
      throw handleError(error, "Failed to read the bot's inventory");
    }
  },
};
