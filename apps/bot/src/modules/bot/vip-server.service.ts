import { RobloxClient } from "@bloxswaps/roblox";
import { Injectable, Logger } from "@nestjs/common";
import { VIP_SERVER_WEBHOOK } from "../../constants/webhook.constants";
import { NotificationService } from "../notification/notification.service";

@Injectable()
export class VipServerService {
  private readonly logger = new Logger(VipServerService.name);

  constructor(
    private readonly roblox: RobloxClient,
    private readonly notificationService: NotificationService,
  ) {}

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
