import { Injectable, Logger } from "@nestjs/common";
import { BotService } from "../../bot/bot.service";

interface BotIdData {
  botId: string;
}

interface BotResponse {
  success: boolean;
  message: string;
}

/**
 * Socket.IO Bot Management Handlers for Admin Panel
 * Handles bot lifecycle operations from the admin interface
 */
@Injectable()
export class BotSocketIoHandler {
  private readonly logger = new Logger(BotSocketIoHandler.name);

  constructor(private readonly botService: BotService) {}

  restartBot = async (
    data: BotIdData,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      if (!data?.botId) {
        if (callback)
          callback({ success: false, message: "botId is required" });
        return;
      }

      this.logger.log(`Restart bot request received for bot: ${data.botId}`);
      this.botService.clearReconnectState(data.botId);
      await this.botService.tryReconnect(data.botId);

      if (callback)
        callback({
          success: true,
          message: `Bot ${data.botId} restarted successfully`,
        });
    } catch (error) {
      this.logger.error(`Error restarting bot ${data?.botId}:`, error);
      if (callback) {
        callback({
          success: false,
          message: `Error restarting bot: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }
  };

  resetVipServer = async (
    data: BotIdData,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      if (!data?.botId) {
        if (callback)
          callback({ success: false, message: "botId is required" });
        return;
      }

      this.logger.log(`VIP server reset requested for bot: ${data.botId}`);
      const { joinCode } = await this.botService.resetVipServer(data.botId);

      if (callback) callback({ success: true, message: joinCode });
    } catch (error) {
      this.logger.error(
        `Error resetting VIP server for bot ${data?.botId}:`,
        error,
      );
      if (callback) {
        callback({
          success: false,
          message: `Error resetting VIP server: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }
  };
}
