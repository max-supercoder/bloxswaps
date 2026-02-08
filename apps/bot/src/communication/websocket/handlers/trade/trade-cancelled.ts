import { sendDiscordNotification } from "../../../../bot-management/utils/notify.js";
import { MESSAGE_TYPES } from "../../../../constants/messaging.constants.js";
import { TRADE_INTEGRITY_WEBHOOK } from "../../../../constants/webhook.constants.js";
import { robloxBlockQueueService } from "../../../../services/roblox-block-queue.service.js";
import { tradeTimeoutService } from "../../../../services/trade-timeout.service.js";
import type { TradeCancelledMessage } from "../../schemas/index.js";
import type { TradeState } from "../../types.js";
import { verifyItemsMovement } from "../../utils/inventory-verification.js";
import { BaseEventHandler } from "../base-handler.js";

/**
 * Handles trade cancellation events
 * Gets emitted when a trade is cancelled/declined
 *
 * Before cancelling, verifies whether items actually moved
 * by comparing inventory snapshots. If items moved, routes to completion instead.
 */
export class TradeCancelledHandler extends BaseEventHandler<TradeCancelledMessage> {
  readonly eventName = "trade_cancelled";

  async handle(message: TradeCancelledMessage): Promise<void> {
    try {
      const { botId } = message;

      this.log("info", `Trade cancelled`, { botId });

      const botState = this.gameSessionManager.getBotState(botId);
      if (!botState?.currentTrade) {
        this.log("info", `No active trade found for bot`, { botId });
        return;
      }

      const tradeState = botState.currentTrade;

      // Cancel trade timeout - trade was cancelled/declined
      tradeTimeoutService.cancelTradeTimeout(tradeState.tradeId);

      if (tradeState.tradeId) {
        const itemsMoved = await this.checkIfItemsMoved(botId, tradeState);

        if (itemsMoved) {
          this.log("info", `Trade integrity: items moved despite cancellation, completing trade`, {
            botId,
            tradeId: tradeState.tradeId,
            userId: tradeState.userId,
          });
          await this.handleAsCompletion(botId, tradeState);
        } else {
          await this.handleAsCancellation(botId, tradeState);
        }
      }

      robloxBlockQueueService.addDelayedBlock(Number(tradeState.robloxUserId), botId);

      this.gameSessionManager.clearBotTrade(botId);
      this.log("info", `Trade state cleared after handling cancelled event`, { botId });
    } catch (error) {
      this.log("error", `Error handling trade cancelled event`, { error });
    }
  }

  /**
   * Fetches current user inventory and compares with snapshot from trade start.
   * Returns true if items appear to have moved, false otherwise.
   * Returns false on any error (safe fallback to cancellation).
   */
  private async checkIfItemsMoved(botId: string, tradeState: TradeState): Promise<boolean> {
    try {
      const initialInventory = tradeState.gameData?.userInventory;
      if (!initialInventory || initialInventory.length === 0) {
        this.log("info", `Trade integrity: no initial inventory snapshot, skipping verification`, {
          botId,
          tradeId: tradeState.tradeId,
        });
        return false;
      }

      const inventoryResponse = await this.gameSessionManager.getUserInventory(
        botId,
        tradeState.robloxUsername,
      );

      if (!inventoryResponse.success || !inventoryResponse.data?.items) {
        this.log("info", `Trade integrity: failed to fetch current inventory, assuming no movement`, {
          botId,
          tradeId: tradeState.tradeId,
          success: inventoryResponse.success,
        });
        return false;
      }

      const currentInventory = inventoryResponse.data.items;

      const result = verifyItemsMovement(
        initialInventory,
        currentInventory,
        tradeState.expectedItems,
        tradeState.expectedBotItems ?? [],
      );

      this.log("info", `Trade integrity verification result`, {
        botId,
        tradeId: tradeState.tradeId,
        itemsMoved: result.itemsMoved,
        details: result.details,
      });

      return result.itemsMoved;
    } catch (error) {
      this.log("error", `Trade integrity: inventory verification failed, defaulting to cancellation`, {
        botId,
        tradeId: tradeState.tradeId,
        error,
      });
      return false;
    }
  }

  /**
   * Normal cancellation flow (items did NOT move).
   */
  private async handleAsCancellation(botId: string, tradeState: TradeState): Promise<void> {
    this.gameSessionManager.clearBotTrade(botId);
    const botTrade = await this.tradeService.getBotTradeById(tradeState.tradeId);
    if (!botTrade) {
      throw Error(
        `No bot trade found in the database for trade BOT TRADE ID: ${tradeState.tradeId}`,
      );
    }

    await Promise.all([
      this.tradeService.cancelEntireTrade(botTrade.trade.id, "Trade cancelled/declined"),
      this.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.TRADE_CANCELLED,
        tradeState.robloxUsername,
      ),
    ]);

    this.log("info", `Trade declined and cancelled`, {
      tradeId: botTrade.trade.id,
      botId,
      userId: tradeState.userId,
    });
  }

  /**
   * Completion flow (items DID move despite cancellation signal).
   */
  private async handleAsCompletion(botId: string, tradeState: TradeState): Promise<void> {
    await Promise.all([
      this.tradeService
        .completeBotTrade(tradeState.tradeId, botId)
        .then(() => {
          this.log("info", `Trade integrity: bot trade completed (was cancelled)`, {
            botId,
            tradeId: tradeState.tradeId,
            userId: tradeState.userId,
          });
        })
        .catch((error) => {
          this.log("error", `Trade integrity: failed to complete bot trade`, {
            botId,
            tradeId: tradeState.tradeId,
            userId: tradeState.userId,
            error,
          });
        }),
      this.fetchAndUpdateUserInventory(botId, tradeState.robloxUsername),
      this.informIfMoreTrades(tradeState, botId),
      sendDiscordNotification(
        `**Trade Integrity Recovery**\n` +
          `Trade was cancelled but items moved — completed instead.\n` +
          `- **Bot Trade ID:** ${tradeState.tradeId}\n` +
          `- **Bot ID:** ${botId}\n` +
          `- **User:** ${tradeState.robloxUsername} (${tradeState.robloxUserId})\n` +
          `- **User ID:** ${tradeState.userId}`,
        TRADE_INTEGRITY_WEBHOOK,
      ),
    ]);
  }

  async validate(message: TradeCancelledMessage): Promise<boolean> {
    if (!message.botId) {
      this.log("info", "Missing botId in trade cancelled message");
      return false;
    }

    return true;
  }
}
