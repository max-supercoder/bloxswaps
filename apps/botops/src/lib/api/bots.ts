import type { Bot } from "@bloxswaps/database";
import { api, handleError } from "./instance";

export const bots = {
  setEnabled: async (botId: Bot["id"], enabled: Bot["enabled"]) => {
    try {
      const { data } = await api.patch<
        ApiResponse<Pick<Bot, "id" | "enabled">>
      >(`/bots/${encodeURIComponent(botId)}/enabled`, { enabled });
      return data.data;
    } catch (error) {
      throw handleError(
        error,
        `Failed to ${enabled ? "enable" : "disable"} the bot`,
      );
    }
  },
};
