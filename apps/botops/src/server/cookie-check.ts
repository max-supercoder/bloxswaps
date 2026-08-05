import type { Bot, BotCookie } from "@bloxswaps/database";
import {
  classifyRobloxFailure,
  RobloxApiError,
  RobloxClient,
} from "@bloxswaps/roblox";
import { env } from "@botops/env.mts";
import type { CookieCheck } from "@botops/src/types/cookie-check";
import { RouteError } from "./errors";
import { getPrisma } from "./prisma";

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

// Roblox phrases its own refusals better than we can, so its message is passed through untouched
const readMessage = (error: unknown): string | null => {
  if (!(error instanceof RobloxApiError)) {
    return error instanceof Error ? error.message : null;
  }
  const { body } = error;
  if (typeof body === "string" && body.trim()) return body;
  if (body && typeof body === "object") {
    if ("message" in body)
      return String((body as { message: unknown }).message);
    const errors = (body as { errors?: { message?: unknown }[] }).errors;
    if (errors?.[0]?.message) return String(errors[0].message);
  }
  return null;
};

export const checkCookie = async (
  botId: Bot["id"],
  cookie: BotCookie["cookie"],
): Promise<CookieCheck> => {
  let user: Awaited<ReturnType<RobloxClient["getAuthenticatedUser"]>>;

  try {
    user = await getClient().getAuthenticatedUser(cookie);
  } catch (error) {
    const failure = classifyRobloxFailure(error);
    const status = error instanceof RobloxApiError ? error.status : null;
    return {
      // Anything other than a refusal says nothing about the cookie — a 429 is not a dead identity
      state: failure === "rejected" ? "rejected" : "unknown",
      robloxUserId: null,
      robloxUsername: null,
      status,
      message: readMessage(error) ?? failure,
      join: null,
    };
  }

  const state = String(user.id) === botId ? "valid" : "wrong-account";

  // A challenged account authenticates perfectly well and still cannot enter its own lobby, so the
  // join attempt is the only thing that answers whether a captcha is what is keeping it out. Its
  // own failure is reported rather than allowed to fail the whole check.
  const bot = await getPrisma().bot.findUnique({
    where: { id: botId },
    select: { placeId: true, linkCode: true },
  });
  const join =
    bot?.placeId && bot.linkCode
      ? await getClient()
          .probeJoinPrivateServer(cookie, Number(bot.placeId), bot.linkCode)
          .catch((error: unknown) => ({
            state: "failed" as const,
            status: 0,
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
