import type { Bot, BotCookie } from "@bloxswaps/database";
import { RouteError } from "./errors";
import { getRobloxClient } from "./roblox";

/**
 * The join code for the account's own VIP server, proven joinable before it is handed back. Mirrors
 * the bot service's VipServerService.ensureJoinableForBot, except the bot row does not exist yet, so
 * the owner is matched on the Roblox user id the cookie resolved to rather than on Bot.id.
 *
 * A server that is disabled is reset (which rotates the code) — an inactive server hands out a code
 * the bot cannot actually enter, and creating a bot around one only defers the failure to launch.
 */
export const ensureJoinableVipServer = async (
  robloxUserId: number,
  placeId: NonNullable<Bot["placeId"]>,
  cookie: BotCookie["cookie"],
): Promise<NonNullable<Bot["linkCode"]>> => {
  const numericPlaceId = Number(placeId);
  if (!Number.isFinite(numericPlaceId)) {
    throw new RouteError(`Place id ${placeId} is not a number`, 400);
  }

  const roblox = getRobloxClient();
  const servers = await roblox.getPrivateServers(numericPlaceId, cookie);
  const owned = servers.find((server) => server.owner?.id === robloxUserId);
  if (!owned) {
    throw new RouteError(
      `That account owns no VIP server on place ${placeId}, so there is no link code to give the bot — buy one on the account first`,
      400,
    );
  }

  const vipServer = await roblox.getVipServer(owned.vipServerId, cookie);
  if (vipServer.active && vipServer.joinCode) return vipServer.joinCode;

  const reset = await roblox.resetVipServer(owned.vipServerId, cookie);
  if (!reset.joinCode) {
    throw new RouteError(
      `VIP server ${owned.vipServerId} was reset but answered with no join code`,
      502,
      true,
    );
  }
  return reset.joinCode;
};
