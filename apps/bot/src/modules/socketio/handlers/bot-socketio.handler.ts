import { Injectable, Logger } from "@nestjs/common";
import { BotService } from "../../bot/bot.service";

interface RestartBotData {
  botId: string;
}

interface RestartBotResponse {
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

  /**
   * Restart a bot by clearing stale reconnect state and triggering a fresh reconnect
   */
  restartBot = async (
    data: RestartBotData,
    callback: (data: RestartBotResponse) => void,
  ): Promise<void> => {
    try {
      if (!data?.botId) {
        if (callback) callback({ success: false, message: "botId is required" });
        return;
      }

      this.logger.log(`Restart bot request received for bot: ${data.botId}`);

      // Clear any stale reconnect state (exhausted attempts, backoff timers)
      this.botService.clearReconnectState(data.botId);

      // Trigger reconnection
      await this.botService.tryReconnect(data.botId);

      if (callback) callback({ success: true, message: `Bot ${data.botId} restarted successfully` });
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
}
