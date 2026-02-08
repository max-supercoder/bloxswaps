import { sendDiscordNotification } from "../../../../bot-management/utils/notify.js";
import { TRADE_INTEGRITY_WEBHOOK } from "../../../../constants/webhook.constants.js";
import { robloxBlockQueueService } from "../../../../services/roblox-block-queue.service.js";
import { tradeTimeoutService } from "../../../../services/trade-timeout.service.js";
import type { BotTradeWithAllRelations } from "../../../services/trade.js";
import type { TradeCompletedMessage } from "../../schemas/index.js";
import type { TradeState } from "../../types.js";
import { BaseEventHandler } from "../base-handler.js";

/**
 * Handles trade completion events
 * Gets emitted when a trade is completed
 *
 */
export class TradeCompletedHandler extends BaseEventHandler<TradeCompletedMessage> {
  readonly eventName = "trade_completed";

  async handle(message: TradeCompletedMessage): Promise<void> {
    try {
      const { botId } = message;

      this.log("info", `Trade completed`, { botId });

      const botState = this.gameSessionManager.getBotState(botId);
      const tradeState = botState?.currentTrade;

      // Resolve the bot trade ID: message > in-memory state > DB fallback
      const botTradeId = message.botTradeId ?? tradeState?.tradeId;

      if (botTradeId) {
        // Cancel trade timeout
        tradeTimeoutService.cancelTradeTimeout(botTradeId);
      }

      if (tradeState) {
        // Tier 2: In-memory state available — existing flow
        await this.completeWithState(botId, tradeState);
      } else if (botTradeId) {
        // Tier 1: No state but message has botTradeId — recover from DB
        this.log("info", `Missing in-memory state, recovering via message botTradeId`, {
          botId,
          botTradeId,
        });
        const botTrade = await this.tradeService.getBotTradeById(botTradeId);
        if (botTrade) {
          await this.completeFromDB(botId, botTrade, "message botTradeId");
        } else {
          this.log("error", `Bot trade not found in DB for message botTradeId`, {
            botId,
            botTradeId,
          });
        }
      } else {
        // Tier 3: No state, no message ID — DB fallback
        this.log("info", `Missing state and botTradeId, attempting DB fallback`, { botId });
        const botTrade = await this.tradeService.getLatestBotTradeForBot(botId);
        if (botTrade) {
          tradeTimeoutService.cancelTradeTimeout(botTrade.id);
          await this.completeFromDB(botId, botTrade, "DB fallback");
        } else {
          this.log("error", `No recoverable bot trade found for bot`, { botId });
        }
      }

      this.gameSessionManager.clearBotTrade(botId);
    } catch (error) {
      this.log("error", `Error handling trade completed event`, { error });
    }
  }

  /**
   * Complete trade using in-memory state (existing flow).
   */
  private async completeWithState(botId: string, tradeState: TradeState): Promise<void> {
    await Promise.all([
      this.tradeService
        .completeBotTrade(tradeState.tradeId, botId)
        .then(() => {
          this.log("info", `Bot trade completed`, {
            botId,
            tradeId: tradeState.tradeId,
            userId: tradeState.userId,
          });
        })
        .catch((error) => {
          this.log("error", `Failed to complete bot trade`, {
            botId,
            tradeId: tradeState.tradeId,
            userId: tradeState.userId,
            error,
          });
        }),
      this.fetchAndUpdateUserInventory(botId, tradeState.robloxUsername),
      this.informIfMoreTrades(tradeState, botId),
    ]);

    robloxBlockQueueService.addDelayedBlock(Number(tradeState.robloxUserId), botId);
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
      this.tradeService
        .completeBotTrade(botTrade.id, botId)
        .then(() => {
          this.log("info", `Trade integrity: bot trade completed via ${recoverySource}`, {
            botId,
            botTradeId: botTrade.id,
            userId: user.id,
          });
        })
        .catch((error) => {
          this.log("error", `Trade integrity: failed to complete bot trade via ${recoverySource}`, {
            botId,
            botTradeId: botTrade.id,
            error,
          });
        }),
      this.fetchAndUpdateUserInventory(botId, user.robloxUsername),
      this.informIfMoreTrades(minimalTradeState, botId),
      sendDiscordNotification(
        `**Trade Completion Recovery (${recoverySource})**\n` +
          `Trade completed but in-memory state was missing — recovered from DB.\n` +
          `- **Bot Trade ID:** ${botTrade.id}\n` +
          `- **Bot ID:** ${botId}\n` +
          `- **User:** ${user.robloxUsername} (${user.robloxUserId})\n` +
          `- **User ID:** ${user.id}\n` +
          `- **Previous Status:** ${botTrade.status}`,
        TRADE_INTEGRITY_WEBHOOK,
      ),
    ]);

    robloxBlockQueueService.addDelayedBlock(Number(user.robloxUserId), botId);
  }

  async validate(message: TradeCompletedMessage): Promise<boolean> {
    if (!message.botId) {
      this.log("info", "Missing botId in trade completed message");
      return false;
    }

    return true;
  }
}
