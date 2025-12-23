import { robloxBlockQueueService } from "../../../../services/roblox-block-queue.service.js";
import { PlayerLeftMessage } from "../../schemas/index.js";
import { BaseEventHandler } from "../base-handler.js";

/**
 * Handles player leave events in the game
 */
export class PlayerLeftHandler extends BaseEventHandler<PlayerLeftMessage> {
  readonly eventName = "player_left";

  async handle(message: PlayerLeftMessage): Promise<void> {
    try {
      const { botId, playerId } = message;

      this.log("info", `Player left`, { botId, playerId });

      robloxBlockQueueService.clearDelayedBlock(playerId);

      const botState = this.gameSessionManager.getBotState(botId);
      if (!botState?.currentTrade) {
        this.log("info", `No active trade for bot`, { botId });
        return;
      }

      const tradeState = botState.currentTrade;

      // Check if the player who left was involved in the current trade
      if (tradeState.robloxUserId === playerId.toString()) {
        this.log("warn", `Player involved in trade left the game`, {
          botId,
          playerId,
          tradeId: tradeState.tradeId,
          username: tradeState.robloxUsername,
        });

        // Cancel the trade since the user left
        this.gameSessionManager.sendBotAction(botId, "cancel_trade");

        // Clear the trade state
        this.gameSessionManager.clearBotTrade(botId);
        this.log("info", `Trade cancelled due to player leaving`, {
          tradeId: tradeState.tradeId,
          botId,
          playerId,
        });
      } else {
        this.log("info", `Player left but not involved in current trade`, {
          botId,
          playerId,
          tradeUserId: tradeState.robloxUserId,
        });
      }
    } catch (error) {
      this.log("error", `Error handling player left event`, { error });
    }
  }

  async validate(message: PlayerLeftMessage): Promise<boolean> {
    if (!message.botId || !message.playerId) {
      this.log("warn", "Missing required fields in player left message", {
        hasBotId: !!message.botId,
        hasPlayerId: !!message.playerId,
      });
      return false;
    }

    return true;
  }
}
