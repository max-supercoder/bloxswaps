import type { Bot } from "@bloxswaps/database";
import { RobloxApiError, RobloxClient } from "@bloxswaps/roblox";
import { env } from "@botops/env.mts";
import type { Blocklist, BlockResult } from "@botops/src/types/block";
import { RouteError } from "./errors";
import { getPrisma } from "./prisma";

let client: RobloxClient | undefined;

// Always through our proxy — a datacenter IP hitting roblox.com directly gets the cookie flagged
const getClient = () => {
  const { PROXY_URL, PROXY_KEY } = env;
  if (!PROXY_URL || !PROXY_KEY) {
    throw new RouteError(
      "PROXY_URL and PROXY_KEY must be set before a block can be sent",
      500,
    );
  }

  client ??= new RobloxClient({ proxyUrl: PROXY_URL, proxyKey: PROXY_KEY });
  return client;
};

// Same order the bot service takes them in, so the console acts as the same identity it would
const getCookie = async (botId: Bot["id"]) => {
  const [row] = await getPrisma().botCookie.findMany({
    where: { botId },
    select: { cookie: true },
    orderBy: { id: "asc" },
    take: 1,
  });
  if (!row) throw new RouteError(`Bot ${botId} has no cookie on file`, 404);
  return row.cookie;
};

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

const attempt = async (run: () => Promise<void>): Promise<BlockResult> => {
  try {
    await run();
    return { ok: true, status: 200, message: null };
  } catch (error) {
    // Returned rather than thrown: "Roblox refused this" is an answer the operator asked for,
    // not a failure of the console. The status and wording are the whole point of the call.
    return {
      ok: false,
      status: error instanceof RobloxApiError ? error.status : 0,
      message: readMessage(error),
    };
  }
};

export const blockUser = async (
  botId: Bot["id"],
  userId: number,
): Promise<BlockResult> => {
  const cookie = await getCookie(botId);
  return attempt(() => getClient().block(userId, cookie));
};

export const unblockUser = async (
  botId: Bot["id"],
  userId: number,
): Promise<BlockResult> => {
  const cookie = await getCookie(botId);
  return attempt(() => getClient().unblock(userId, cookie));
};

/**
 * Roblox's blocklist for this bot. The bot service keeps its own in-memory set, but that is cleared
 * on every restart and only ever holds blocks it made itself, so it cannot answer "is this player
 * actually blocked".
 */
export const readBlocklist = async (botId: Bot["id"]): Promise<Blocklist> => {
  const cookie = await getCookie(botId);
  const userIds = await getClient().getBlockedUserIds(cookie);
  return { botId, userIds, readAt: Date.now() };
};
