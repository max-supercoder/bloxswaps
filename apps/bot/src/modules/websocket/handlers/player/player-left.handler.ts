import { BotTradeStatus, TradeCancelReason } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { PLAYER_STATS_WEBHOOK } from "../../../../constants/webhook.constants";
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
    const { botId, playerId, username, displayName } = message;
    const currentTradeState =
      this.ctx.gameSessionManager.getBotState(botId)?.currentTrade;

    this.log(
      "info",
      "Player left",
      this.buildLogContext({
        message,
        tradeState: currentTradeState,
      }),
    );

    const bot = await this.ctx.prisma.bot.findUnique({ where: { id: botId } });
    void this.ctx.notificationService.sendDiscordNotification(
      `**Player Left**\n` +
        `**Player:** ${username} (${displayName})\n` +
        `**Player ID:** ${playerId}\n` +
        `**Bot:** ${bot?.name ?? botId}`,
      PLAYER_STATS_WEBHOOK,
    );

    this.robloxBlockQueueService.clearDelayedBlock(playerId, botId);

    // The leaving player is mid in-game trade with this bot — abort the in-game
    // trade through Lua (DB cancel follows via the trade_cancelled event).
    if (currentTradeState?.robloxUserId === playerId.toString()) {
      const updatedTradeState = {
        ...currentTradeState,
        cancellationReason: TradeCancelReason.PLAYER_LEFT,
      };

      this.ctx.gameSessionManager.recordTradeEvent(
        botId,
        "markTradeCancellationReason",
        {
          tradeId: currentTradeState.tradeId,
          reason: TradeCancelReason.PLAYER_LEFT,
        },
      );
      this.ctx.gameSessionManager.updateBotState(botId, {
        currentTrade: updatedTradeState,
      });

      this.log("info", "Player involved in trade left the game", {
        botId,
        playerId,
        botTradeId: currentTradeState.tradeId,
        databaseUserId: currentTradeState.userId,
        robloxUserId: currentTradeState.robloxUserId,
        robloxUsername: currentTradeState.robloxUsername,
        cancellationReason: TradeCancelReason.PLAYER_LEFT,
      });

      this.ctx.gameSessionManager
        .sendBotAction(botId, "cancel_trade")
        .catch((err: unknown) =>
          this.logger.error("Failed to send cancel_trade action", err),
        );
      return;
    }

    // The player left the lobby before starting the in-game trade with this bot.
    // If they still have a pending bot trade here (i.e. they didn't already finish
    // this bot and move on to the next), cancel their trade on the website.
    const userTrade = await this.ctx.tradeService.getUserTrade(username);
    const hasPendingTradeOnThisBot = userTrade?.botTrades.some(
      (bt) => bt.botId === botId && bt.status === BotTradeStatus.IN_PROGRESS,
    );
    if (!userTrade || !hasPendingTradeOnThisBot) {
      this.log("info", "Player left but has no pending trade on this bot", {
        botId,
        playerId,
        username,
      });
      return;
    }

    await this.ctx.tradeService.cancelEntireTrade(
      userTrade.id,
      TradeCancelReason.PLAYER_LEFT,
    );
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
