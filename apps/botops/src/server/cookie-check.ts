import type { Bot, BotCookie } from "@bloxswaps/database";
import {
  classifyRobloxFailure,
  RobloxApiError,
  type RobloxClient,
} from "@bloxswaps/roblox";
import type { CookieCheck } from "@botops/src/types/cookie-check";
import { getPrisma } from "./prisma";
import { getRobloxClient, readRobloxErrorMessage } from "./roblox";

export const checkCookie = async (
  botId: Bot["id"],
  cookie: BotCookie["cookie"],
): Promise<CookieCheck> => {
  let user: Awaited<ReturnType<RobloxClient["getAuthenticatedUser"]>>;

  try {
    user = await getRobloxClient().getAuthenticatedUser(cookie);
  } catch (error) {
    const failure = classifyRobloxFailure(error);
    const status = error instanceof RobloxApiError ? error.status : null;
    return {
      // Anything other than a refusal says nothing about the cookie — a 429 is not a dead identity
      state: failure === "rejected" ? "rejected" : "unknown",
      robloxUserId: null,
      robloxUsername: null,
      status,
      message: readRobloxErrorMessage(error) ?? failure,
      join: null,
    };
  }

  const state = String(user.id) === botId ? "valid" : "wrong-account";

  // A challenged account authenticates fine yet cannot enter its own lobby — only a join says so
  const bot = await getPrisma().bot.findUnique({
    where: { id: botId },
    select: { placeId: true },
  });
  const join = bot?.placeId
    ? await getRobloxClient()
        .probeJoin(cookie, Number(bot.placeId))
        .catch((error: unknown) => ({
          state: "failed" as const,
          status: null,
          message: error instanceof Error ? error.message : "probe failed",
        }))
    : null;

  return {
    state,
    robloxUserId: user.id,
    robloxUsername: user.name,
    status: 200,
    message: null,
    join,
  };
};
