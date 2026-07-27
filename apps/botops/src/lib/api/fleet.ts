import type { Bot } from "@bloxswaps/database";
import type {
  BotDetailPayload,
  FleetPayload,
} from "@botops/src/types/api-payload";
import { api, handleError } from "./instance";

const list = async () => {
  try {
    const { data } = await api.get<ApiResponse<FleetPayload>>("/fleet");
    return data.data;
  } catch (error) {
    throw handleError(error, "We could not read the fleet snapshot");
  }
};

const get = async (botId: Bot["id"]) => {
  try {
    const { data } = await api.get<ApiResponse<BotDetailPayload>>(
      `/bots/${encodeURIComponent(botId)}`,
    );
    return data.data;
  } catch (error) {
    throw handleError(error, `We could not read bot ${botId}`);
  }
};

export const fleet = { list, get };
