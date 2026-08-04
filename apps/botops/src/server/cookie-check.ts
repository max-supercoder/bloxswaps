import type { Bot, BotCookie } from "@bloxswaps/database";
import {
  classifyRobloxFailure,
  RobloxApiError,
  RobloxClient,
} from "@bloxswaps/roblox";
import { env } from "@botops/env.mts";
import type { CookieCheck } from "@botops/src/types/cookie-check";
import { RouteError } from "./errors";

let client: RobloxClient | undefined;

// Always through our proxy — a datacenter IP hitting roblox.com directly gets the cookie flagged
const getClient = () => {
  const { PROXY_URL, PROXY_KEY } = env;
  if (!PROXY_URL || !PROXY_KEY) {
    throw new RouteError(
      "PROXY_URL and PROXY_KEY must be set before a cookie can be checked",
      500,
    );
  }

  client ??= new RobloxClient({
    proxyUrl: PROXY_URL,
    proxyKey: PROXY_KEY,
  });
  return client;
};

export const checkCookie = async (
  botId: Bot["id"],
  cookie: BotCookie["cookie"],
): Promise<CookieCheck> => {
  try {
    const user = await getClient().getAuthenticatedUser(cookie);
    return {
      state: String(user.id) === botId ? "valid" : "wrong-account",
      robloxUserId: user.id,
      robloxUsername: user.name,
    };
  } catch (error) {
    const failure = classifyRobloxFailure(error);
    if (failure === "rejected") {
      return { state: "rejected", robloxUserId: null, robloxUsername: null };
    }
    // Anything else says nothing about the cookie — a 429 or a proxy blip is not a dead identity
    return {
      state: "unknown",
      robloxUserId: null,
      robloxUsername: null,
      detail:
        error instanceof RobloxApiError
          ? `${failure} (HTTP ${error.status})`
          : failure,
    };
  }
};
