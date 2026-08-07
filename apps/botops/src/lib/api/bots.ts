import type { Bot } from "@bloxswaps/database";
import type {
  CreateBotRequest,
  CreateBotResult,
} from "@botops/src/types/bot-creation";
import { api, handleError } from "./instance";

// Resolving the account and probing adb are both network round trips, so the default 20s is too tight
const CREATE_BOT_TIMEOUT_MS = 60_000;

export const bots = {
  create: async (request: CreateBotRequest) => {
    try {
      const { data } = await api.post<ApiResponse<CreateBotResult>>(
        "/bots",
        request,
        { timeout: CREATE_BOT_TIMEOUT_MS },
      );
      return data.data;
    } catch (error) {
      throw handleError(error, "Failed to create the bot");
    }
  },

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
