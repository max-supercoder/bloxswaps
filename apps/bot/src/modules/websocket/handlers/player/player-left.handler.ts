import { Injectable } from "@nestjs/common";
import { RobloxBlockQueueService } from "../../../roblox/roblox-block-queue.service";
import type { PlayerLeftMessage } from "../../schemas";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

/**
 * Handles player leave events in the game
 */
@Injectable()
export class PlayerLeftHandler extends BaseEventHandler<PlayerLeftMessage> {
  readonly eventName = "player_left";

  constructor(
    ctx: HandlerContext,
    private readonly robloxBlockQueueService: RobloxBlockQueueService,
  ) {
    super(ctx);
  }

  async handle(message: PlayerLeftMessage): Promise<void> {
    const { botId, playerId } = message;

    this.log("info", "Player left", { botId, playerId: String(playerId) });

    this.robloxBlockQueueService.clearDelayedBlock(playerId);

    const botState = this.ctx.gameSessionManager.getBotState(botId);
    if (!botState?.currentTrade) {
      this.log("info", "No active trade for bot", { botId });
      return;
    }

    const tradeState = botState.currentTrade;

    if (tradeState.robloxUserId === playerId.toString()) {
      this.log("info", "Player involved in trade left the game", {
        botId,
        playerId: String(playerId),
        tradeId: String(tradeState.tradeId),
        username: tradeState.robloxUsername,
      });

      this.ctx.gameSessionManager
        .sendBotAction(botId, "cancel_trade")
        .catch((err: unknown) =>
          this.logger.error("Failed to send cancel_trade action", err),
        );
    } else {
      this.log("info", "Player left but not involved in current trade", {
        botId,
        playerId: String(playerId),
        tradeUserId: tradeState.robloxUserId,
      });
    }
  }

  async validate(message: PlayerLeftMessage): Promise<boolean> {
    if (!message.botId || !message.playerId) {
      this.log("info", "Missing required fields in player left message", {
        hasBotId: String(!!message.botId),
        hasPlayerId: String(!!message.playerId),
      });
      return false;
    }

    return true;
  }
}
