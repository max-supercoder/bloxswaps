import type { Bot, BotCookie } from "@bloxswaps/database";
import {
  classifyRobloxFailure,
  RobloxApiError,
  type RobloxClient,
} from "@bloxswaps/roblox";
import type {
  CookieCheck,
  CookiePreview,
} from "@botops/src/types/cookie-check";
import { getPrisma } from "./prisma";
import { getRobloxClient, readRobloxErrorMessage } from "./roblox";

/**
 * Resolve a pasted cookie to its account so the create dialog can name it before anything is
 * written. Identity only: the VIP-server check that create also runs costs two more round trips,
 * and this fires on every blur.
 */
export const previewCookie = async (
  cookie: BotCookie["cookie"],
): Promise<CookiePreview> => {
  let user: Awaited<ReturnType<RobloxClient["getAuthenticatedUser"]>>;

  try {
    user = await getRobloxClient().getAuthenticatedUser(cookie);
  } catch (error) {
    const failure = classifyRobloxFailure(error);
    return {
      // Anything other than a refusal says nothing about the cookie — a 429 is not a dead identity
      state: failure === "rejected" ? "rejected" : "unknown",
      robloxUserId: null,
      robloxUsername: null,
      status: error instanceof RobloxApiError ? error.status : null,
      message: readRobloxErrorMessage(error) ?? failure,
      existingBotId: null,
    };
  }

  const existing = await getPrisma().bot.findUnique({
    where: { id: String(user.id) },
    select: { id: true },
  });

  return {
    state: "valid",
    robloxUserId: user.id,
    robloxUsername: user.name,
    status: 200,
    message: null,
    existingBotId: existing?.id ?? null,
  };
};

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
