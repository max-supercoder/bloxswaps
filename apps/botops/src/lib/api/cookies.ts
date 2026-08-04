import type { Bot, BotCookie } from "@bloxswaps/database";
import type { CookieCheck } from "@botops/src/types/cookie-check";
import { api, handleError } from "./instance";

const path = (botId: Bot["id"]) => `/bots/${encodeURIComponent(botId)}/cookies`;

export const cookies = {
  list: async (botId: Bot["id"]) => {
    try {
      const { data } = await api.get<ApiResponse<BotCookie[]>>(path(botId));
      return data.data;
    } catch (error) {
      throw handleError(error, "Failed to read this bot's cookies");
    }
  },

  add: async (botId: Bot["id"], cookie: BotCookie["cookie"]) => {
    try {
      const { data } = await api.post<ApiResponse<BotCookie>>(path(botId), {
        cookie,
      });
      return data.data;
    } catch (error) {
      throw handleError(error, "Failed to add the cookie");
    }
  },

  update: async (
    botId: Bot["id"],
    cookieId: BotCookie["id"],
    cookie: BotCookie["cookie"],
  ) => {
    try {
      const { data } = await api.patch<ApiResponse<BotCookie>>(
        `${path(botId)}/${encodeURIComponent(cookieId)}`,
        { cookie },
      );
      return data.data;
    } catch (error) {
      throw handleError(error, "Failed to save the cookie");
    }
  },

  check: async (botId: Bot["id"], cookieId: BotCookie["id"]) => {
    try {
      const { data } = await api.post<ApiResponse<CookieCheck>>(
        `${path(botId)}/${encodeURIComponent(cookieId)}/check`,
      );
      return data.data;
    } catch (error) {
      throw handleError(error, "Failed to check the cookie");
    }
  },

  remove: async (botId: Bot["id"], cookieId: BotCookie["id"]) => {
    try {
      await api.delete(`${path(botId)}/${encodeURIComponent(cookieId)}`);
    } catch (error) {
      throw handleError(error, "Failed to delete the cookie");
    }
  },
};
