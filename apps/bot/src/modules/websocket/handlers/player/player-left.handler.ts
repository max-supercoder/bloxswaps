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

    // Resolve the leaver's in-progress leg on THIS bot from the DB — in-memory currentTrade may have rolled to the next trade (busy-bot case).
    const userTrade = await this.ctx.tradeService.getUserTrade(username);
    const leg = userTrade?.botTrades.find(
      (bt) => bt.botId === botId && bt.status === BotTradeStatus.IN_PROGRESS,
    );

    // Not their leg — leaving a later bot's lobby is normal multi-bot navigation, not a cancel.
    if (!userTrade || !leg) {
      this.log(
        "info",
        "Player left but this bot isn't their current bot trade",
        {
          botId,
          playerId,
          username,
        },
      );
      return;
    }

    // Mark reason on the live trade so a resulting trade_cancelled attributes PLAYER_LEFT.
    if (currentTradeState?.robloxUserId === playerId.toString()) {
      this.ctx.gameSessionManager.updateBotState(botId, {
        currentTrade: {
          ...currentTradeState,
          cancellationReason: TradeCancelReason.PLAYER_LEFT,
        },
      });
    }

    this.log("info", "Player involved in trade left the game", {
      botId,
      playerId,
      botTradeId: leg.id,
      username,
      cancellationReason: TradeCancelReason.PLAYER_LEFT,
    });

    // Free the bot in-game now; defer the DB cancel so an in-flight completion for this leg wins.
    this.ctx.gameSessionManager
      .sendBotAction(botId, "cancel_trade")
      .catch((err: unknown) =>
        this.logger.error("Failed to send cancel_trade action", err),
      );

    this.ctx.tradeService.scheduleTradeCancellation(
      leg.id,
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
