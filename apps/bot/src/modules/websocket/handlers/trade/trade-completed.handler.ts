import { Injectable } from "@nestjs/common";
import { TRADE_INTEGRITY_WEBHOOK } from "../../../../constants/webhook.constants";
import type { BotTradeWithAllRelations } from "../../../trade/trade.types";
import type { TradeCompletedMessage } from "../../schemas";
import type { TradeState } from "../../websocket.types";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";
import { RobloxBlockQueueService } from "../../../roblox/roblox-block-queue.service";
import { TradeTimeoutService } from "../../../trade/trade-timeout.service";

/**
 * Handles trade completion events
 * Gets emitted when a trade is completed
 */
@Injectable()
export class TradeCompletedHandler extends BaseEventHandler<TradeCompletedMessage> {
  readonly eventName = "trade_completed";

  constructor(
    ctx: HandlerContext,
    private readonly robloxBlockQueueService: RobloxBlockQueueService,
    private readonly tradeTimeoutService: TradeTimeoutService,
  ) {
    super(ctx);
  }

  async handle(message: TradeCompletedMessage): Promise<void> {
    const { botId } = message;

    try {
      this.log("info", "Trade completed", { botId });

      const botState = this.ctx.gameSessionManager.getBotState(botId);
      const tradeState = botState?.currentTrade;

      const botTradeId = message.botTradeId ?? tradeState?.tradeId;

      if (botTradeId) this.tradeTimeoutService.cancelTradeTimeout(botTradeId);

      if (tradeState) {
        await this.completeWithState(botId, tradeState);
      } else if (botTradeId) {
        this.log("info", "Missing in-memory state, recovering via message botTradeId", {
          botId,
          botTradeId: String(botTradeId),
        });
        const botTrade = await this.ctx.tradeService.getBotTradeById(botTradeId);
        if (botTrade) {
          await this.completeFromDB(botId, botTrade, "message botTradeId");
        } else {
          this.log("error", "Bot trade not found in DB for message botTradeId", {
            botId,
            botTradeId: String(botTradeId),
          });
        }
      } else {
        this.log("info", "Missing state and botTradeId, attempting DB fallback", { botId });
        const botTrade = await this.ctx.tradeService.getLatestBotTradeForBot(botId);
        if (botTrade) {
          this.tradeTimeoutService.cancelTradeTimeout(botTrade.id);
          await this.completeFromDB(botId, botTrade, "DB fallback");
        } else {
          this.log("error", "No recoverable bot trade found for bot", { botId });
        }
      }
    } finally {
      this.ctx.gameSessionManager.clearBotTrade(botId);
    }
  }

  /**
   * Complete trade using in-memory state (existing flow).
   */
  private async completeWithState(botId: string, tradeState: TradeState): Promise<void> {
    await Promise.all([
      this.ctx.tradeService
        .completeBotTrade(tradeState.tradeId, botId)
        .then(() => {
          this.log("info", "Bot trade completed", {
            botId,
            tradeId: String(tradeState.tradeId),
            userId: tradeState.userId,
          });
        })
        .catch((error: unknown) => {
          this.log("error", "Failed to complete bot trade", {
            botId,
            tradeId: String(tradeState.tradeId),
            userId: tradeState.userId,
            error: error instanceof Error ? error.message : String(error),
          });
        }),
      this.fetchAndUpdateUserInventory(botId, tradeState.robloxUsername),
      this.informIfMoreTrades(tradeState, botId),
    ]);

    this.robloxBlockQueueService.addDelayedBlock(Number(tradeState.robloxUserId), botId);
  }

  /**
   * Complete trade from DB when in-memory state is missing.
   * Reconstructs minimal TradeState from DB data.
   */
  private async completeFromDB(
    botId: string,
    botTrade: BotTradeWithAllRelations,
    recoverySource: string,
  ): Promise<void> {
    const user = botTrade.trade.user;
    const minimalTradeState: TradeState = {
      tradeId: botTrade.id,
      tradeNonce: "db-recovery",
      userId: user.id,
      robloxUserId: user.robloxUserId,
      robloxUsername: user.robloxUsername,
      botItemsAdded: true,
      userItems: [],
      botItems: [],
      expectedItems: [],
      expectedBotItems: [],
      gameData: {},
    };

    await Promise.all([
      this.ctx.tradeService
        .completeBotTrade(botTrade.id, botId)
        .then(() => {
          this.log("info", `Trade integrity: bot trade completed via ${recoverySource}`, {
            botId,
            botTradeId: String(botTrade.id),
            userId: user.id,
          });
        })
        .catch((error: unknown) => {
          this.log("error", `Trade integrity: failed to complete bot trade via ${recoverySource}`, {
            botId,
            botTradeId: String(botTrade.id),
            error: error instanceof Error ? error.message : String(error),
          });
        }),
      this.fetchAndUpdateUserInventory(botId, user.robloxUsername),
      this.informIfMoreTrades(minimalTradeState, botId),
      this.ctx.notificationService.sendDiscordNotification(
        `**Trade Completion Recovery (${recoverySource})**\n` +
          `Trade completed but in-memory state was missing -- recovered from DB.\n` +
          `- **Bot Trade ID:** ${botTrade.id}\n` +
          `- **Bot ID:** ${botId}\n` +
          `- **User:** ${user.robloxUsername} (${user.robloxUserId})\n` +
          `- **User ID:** ${user.id}\n` +
          `- **Previous Status:** ${botTrade.status}`,
        TRADE_INTEGRITY_WEBHOOK,
      ),
    ]);

    this.robloxBlockQueueService.addDelayedBlock(Number(user.robloxUserId), botId);
  }

  async validate(message: TradeCompletedMessage): Promise<boolean> {
    if (!message.botId) {
      this.log("info", "Missing botId in trade completed message");
      return false;
    }

    return true;
  }
}
