import type { Bot, BotCookie } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { RobloxClient } from "@bloxswaps/roblox";
import { Injectable, Logger } from "@nestjs/common";
import { VIP_SERVER_WEBHOOK } from "../../constants/webhook.constants";
import { validateBotConnection } from "../../schemas/bot/bot.schema";
import { NotificationService } from "../notification/notification.service";

@Injectable()
export class VipServerService {
  private readonly logger = new Logger(VipServerService.name);

  // Serialize resets per bot so a reconnect and an admin reset can't both rotate
  // the join code and race the linkCode DB write (last-writer-wins)
  private readonly resetLocks = new Map<Bot["id"], Promise<unknown>>();

  constructor(
    private readonly roblox: RobloxClient,
    private readonly notificationService: NotificationService,
    private readonly prisma: PrismaService,
  ) {}

  private withBotLock<T>(botId: Bot["id"], fn: () => Promise<T>): Promise<T> {
    const prev = this.resetLocks.get(botId) ?? Promise.resolve();
    const run = prev.then(fn, fn);
    this.resetLocks.set(
      botId,
      run.catch(() => {}),
    );
    return run;
  }

  // Reset the bot's own VIP server and persist the new join code, serialized per bot
  resetForBot(
    bot: Bot,
    cookie: BotCookie["cookie"],
  ): Promise<{ joinCode: NonNullable<Bot["linkCode"]> }> {
    return this.withBotLock(bot.id, async () => {
      const { placeId } = validateBotConnection(bot);
      const vipServerId = await this.getVipServerId(placeId, bot.id, cookie);
      return this.applyReset(bot, vipServerId, cookie);
    });
  }

  // Ensure the bot can actually join its own VIP server before launch. Resets (rotating the
  // join code, kicking occupants) only when the server is disabled or full without the bot in
  // it — otherwise the bot can just rejoin, so we leave any traders already inside in place.
  async ensureJoinableForBot(
    bot: Bot,
    cookie: BotCookie["cookie"],
  ): Promise<{ joinCode: NonNullable<Bot["linkCode"]> }> {
    const { placeId } = validateBotConnection(bot);
    const robloxUserId = parseInt(bot.id, 10);
    if (Number.isNaN(robloxUserId))
      throw new Error(
        `Invalid botId "${bot.id}" — expected a numeric Roblox user ID`,
      );

    const numericPlaceId = Number(placeId);
    if (Number.isNaN(numericPlaceId))
      throw new Error(
        `Invalid placeId "${placeId}" — expected a numeric place ID`,
      );

    const servers = await this.roblox.getPrivateServers(numericPlaceId, cookie);
    const ownServer = servers.find((s) => s.owner?.id === robloxUserId);
    if (!ownServer)
      throw new Error(
        `No VIP server owned by bot ${bot.id} found for placeId ${placeId}`,
      );

    const vipServer = await this.roblox.getVipServer(
      ownServer.vipServerId,
      cookie,
    );
    const isFull = ownServer.playing >= ownServer.maxPlayers;
    const botPresent = ownServer.players.some((p) => p.id === robloxUserId);

    // Joinable = enabled, has a join code, and the bot either has room or is
    // already inside. A missing join code is a third way to be unusable, not an
    // error: throwing there left the bot permanently unlaunchable, because the
    // only thing that mints a new code is the reset below.
    if (vipServer.active && vipServer.joinCode && (!isFull || botPresent))
      return { joinCode: vipServer.joinCode };

    this.logger.log(
      `Bot ${bot.name} VIP server not joinable (active=${vipServer.active}, hasJoinCode=${Boolean(vipServer.joinCode)}, full=${isFull}, botPresent=${botPresent}) — resetting`,
    );
    return this.withBotLock(bot.id, () =>
      this.applyReset(bot, ownServer.vipServerId, cookie),
    );
  }

  // Rotate the join code for a known VIP server id and persist it. No lock of its own —
  // every caller invokes it inside withBotLock so resets can't race per bot.
  private async applyReset(
    bot: Bot,
    vipServerId: number,
    cookie: BotCookie["cookie"],
  ): Promise<{ joinCode: NonNullable<Bot["linkCode"]> }> {
    const { joinCode } = await this.resetVipServer(
      bot.name,
      vipServerId,
      cookie,
    );
    // A lobby owner's trade bots are paired to it BY the shared linkCode, and they
    // join its server rather than owning one. Rotating the owner's code without
    // carrying it across would silently unpair them and strand them in the old
    // server, so both writes land together.
    const previousLinkCode = bot.linkCode;
    await this.prisma.$transaction(async (tx) => {
      await tx.bot.update({
        where: { id: bot.id },
        data: { linkCode: joinCode },
      });
      if (!bot.lobbyOwner || !previousLinkCode) return;
      await tx.bot.updateMany({
        where: { lobbyOwner: false, linkCode: previousLinkCode },
        data: { linkCode: joinCode },
      });
    });
    return { joinCode };
  }

  /**
   * Get the bot's own VIP server ID by listing private servers and filtering by the bot's Roblox user ID.
   * @param botId The bot's Roblox user ID (stored as bot.id in the database)
   */
  async getVipServerId(
    placeId: string,
    botId: string,
    cookie: string,
  ): Promise<number> {
    const robloxUserId = parseInt(botId, 10);
    if (Number.isNaN(robloxUserId))
      throw new Error(
        `Invalid botId "${botId}" — expected a numeric Roblox user ID`,
      );

    const numericPlaceId = Number(placeId);
    if (Number.isNaN(numericPlaceId))
      throw new Error(
        `Invalid placeId "${placeId}" — expected a numeric place ID`,
      );

    const servers = await this.roblox.getPrivateServers(numericPlaceId, cookie);
    const ownServer = servers.find((s) => s.owner?.id === robloxUserId);
    if (!ownServer)
      throw new Error(
        `No VIP server owned by bot ${botId} found for placeId ${placeId}`,
      );

    return ownServer.vipServerId;
  }

  /**
   * Reset a VIP server: disable then re-enable with a new join code in one step.
   * Notifies Discord if the subscription has insufficient funds.
   */
  async resetVipServer(
    botName: string,
    vipServerId: number,
    cookie: string,
  ): Promise<{ joinCode: string }> {
    const data = await this.roblox.resetVipServer(vipServerId, cookie);

    if (!data.joinCode)
      throw new Error(
        `VIP server ${vipServerId} reset succeeded but no joinCode returned`,
      );

    this.logger.log(
      `VIP server ${vipServerId} reset for bot ${botName}, new joinCode: ${data.joinCode}`,
    );

    if (!data.subscription?.hasInsufficientFunds)
      return { joinCode: data.joinCode };

    this.logger.warn(
      `Bot ${botName} VIP server has insufficient funds for renewal`,
    );
    await this.notificationService.sendDiscordNotification(
      `⚠️ **VIP Server Insufficient Funds**\nBot **${botName}** — server ID \`${vipServerId}\` cannot renew (expires ${data.subscription.expirationDate}). Please add Robux.`,
      VIP_SERVER_WEBHOOK,
    );

    return { joinCode: data.joinCode };
  }
}
