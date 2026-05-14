import { Injectable, Logger } from "@nestjs/common";
import { BotProvisioningService } from "../../provisioning/bot-provisioning.service";

interface RegisterBotData {
  username?: string;
  password?: string;
  ip?: string;
  placeId?: string;
  lobbyOwner?: boolean;
}

interface RegisterBotResponse {
  success: boolean;
  message: string;
  botId?: string;
  name?: string;
  adbPort?: number;
}

/**
 * Socket.IO bot-provisioning handler for the admin panel — browser-login a
 * Roblox account, persist it, clone the host's template emulator, and enable
 * the bot. Long-running (login + clone can take minutes); the ack carries the
 * result so the admin panel can show progress.
 */
@Injectable()
export class ProvisioningSocketIoHandler {
  private readonly logger = new Logger(ProvisioningSocketIoHandler.name);

  constructor(
    private readonly botProvisioningService: BotProvisioningService,
  ) {}

  registerBot = async (
    data: RegisterBotData,
    callback: (data: RegisterBotResponse) => void,
  ): Promise<void> => {
    try {
      const { username, password, ip, placeId, lobbyOwner } = data ?? {};
      if (!username || !password || !ip) {
        if (callback)
          callback({
            success: false,
            message: "username, password and ip are required",
          });
        return;
      }

      this.logger.log(
        `Register bot request received for "${username}" on ${ip}`,
      );
      const result = await this.botProvisioningService.registerBot({
        username,
        password,
        ip,
        placeId,
        lobbyOwner,
      });

      if (callback)
        callback({
          success: true,
          message: `Bot ${result.name} provisioned on ${result.ip}:${result.adbPort}`,
          botId: result.botId,
          name: result.name,
          adbPort: result.adbPort,
        });
    } catch (error) {
      // Log only the message — the error may be an axios error carrying the
      // request body (username/password) in error.config.data.
      const message = error instanceof Error ? error.message : "Unknown error";
      this.logger.error(`Error registering bot: ${message}`);
      if (callback)
        callback({
          success: false,
          message: `Error registering bot: ${message}`,
        });
    }
  };
}
