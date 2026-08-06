import type { Bot, BotCookie } from "@bloxswaps/database";
import type {
  CaptchaSolve,
  CaptchaSolveHandle,
} from "@botops/src/types/captcha-solve";
import { api, handleError } from "./instance";

// A poll is what advances the job: it reads NegTVN and, once the job clears, runs the confirming
// join probes before it answers — well past the read budget the instance carries.
const SOLVE_REQUEST_TIMEOUT_MS = 60_000;

const path = (botId: Bot["id"], cookieId: BotCookie["id"]) =>
  `/bots/${encodeURIComponent(botId)}/cookies/${encodeURIComponent(cookieId)}/solve`;

export const captcha = {
  start: async (botId: Bot["id"], cookieId: BotCookie["id"]) => {
    try {
      const { data } = await api.post<ApiResponse<CaptchaSolveHandle>>(
        path(botId, cookieId),
        undefined,
        { timeout: SOLVE_REQUEST_TIMEOUT_MS },
      );
      return data.data;
    } catch (error) {
      throw handleError(error, "Failed to start the solve");
    }
  },

  poll: async (
    botId: Bot["id"],
    cookieId: BotCookie["id"],
    jobId: CaptchaSolve["jobId"],
  ) => {
    try {
      const { data } = await api.get<ApiResponse<CaptchaSolve>>(
        path(botId, cookieId),
        { params: { jobId }, timeout: SOLVE_REQUEST_TIMEOUT_MS },
      );
      return data.data;
    } catch (error) {
      throw handleError(error, `Failed to read solve ${jobId}`);
    }
  },
};
