import {
  actionableLegs,
  depositCancelCascades,
  isDepositLeg,
} from "@bloxswaps/common";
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
    // Keyed on the roblox id: a user who renamed mid-session used to be unfindable here, so their leg never cancelled on leave.
    const user = await this.ctx.userService.getUser(playerId.toString());
    const userTrade = user
      ? await this.ctx.tradeService.getUserTrade(user.id)
      : null;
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

    // They left this bot's lobby — unblock user-initiated cancellation of this leg.
    await this.ctx.tradeService.clearBotTradeJoined(userTrade, leg.id);

    // Re-read the bot's open window now — the getUserTrade await above could have let it roll to
    // another leg, and the entry-time snapshot would be stale.
    const openTrade =
      this.ctx.gameSessionManager.getBotState(botId)?.currentTrade;

    this.log("info", "Player involved in trade left the game", {
      botId,
      playerId,
      botTradeId: leg.id,
      botOpenTradeId: openTrade?.tradeId ?? null,
      username,
      cancellationReason: TradeCancelReason.PLAYER_LEFT,
    });

    // cancel_trade is bot-scoped — only fire it when the bot's open window is this leaver's leg, else we'd decline another user's live trade on this shared bot.
    if (openTrade?.tradeId === leg.id) {
      this.ctx.gameSessionManager.updateBotState(botId, {
        currentTrade: {
          ...openTrade,
          cancellationReason: TradeCancelReason.PLAYER_LEFT,
        },
      });
      this.ctx.gameSessionManager
        .sendBotAction(botId, "cancel_trade")
        .catch((err: unknown) =>
          this.logger.error("Failed to send cancel_trade action", err),
        );
    }

    // Only cancel when they left an actionable bot: leaving a withdraw bot while the deposit is pending is normal navigation, not a cancel.
    if (!actionableLegs(userTrade.botTrades).some((leg) => leg.botId === botId))
      return;

    // Deferred so an in-flight completion wins. Leaving the deposit tears down the whole trade only
    // when the user can't fund the remaining withdrawals without it; otherwise (funded deposit, or any
    // withdraw lobby) just that leg is cancelled — withdraws are independent.
    const cascades =
      isDepositLeg(leg) &&
      depositCancelCascades(
        userTrade.user.siteBalance,
        userTrade.appItemsValue,
      );
    if (cascades)
      this.ctx.tradeService.scheduleTradeCancellation(
        leg.id,
        TradeCancelReason.PLAYER_LEFT,
      );
    else
      this.ctx.tradeService.scheduleLegCancellation(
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
