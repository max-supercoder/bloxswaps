import type { Bot, BotCookie } from "@bloxswaps/database";
import type {
  CreateBotRequest,
  CreateBotResult,
} from "@botops/src/types/bot-creation";
import type { CookiePreview } from "@botops/src/types/cookie-check";
import type { ProvisionIdentity } from "@botops/src/types/emulator";
import { api, handleError } from "./instance";

// Resolving the account, reading its VIP server and probing adb are all network round trips, so the
// default 20s is too tight
const CREATE_BOT_TIMEOUT_MS = 60_000;

export const bots = {
  checkCookie: async (cookie: BotCookie["cookie"]) => {
    try {
      const { data } = await api.post<ApiResponse<CookiePreview>>(
        "/bots/cookie-check",
        { cookie },
      );
      return data.data;
    } catch (error) {
      throw handleError(error, "Failed to check the cookie");
    }
  },

  // Every account that has a device on file. A bot missing from this list has no identity yet.
  identities: async () => {
    try {
      const { data } =
        await api.get<ApiResponse<ProvisionIdentity[]>>("/bots/identities");
      return data.data;
    } catch (error) {
      throw handleError(error, "Failed to read the fleet's device identities");
    }
  },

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
