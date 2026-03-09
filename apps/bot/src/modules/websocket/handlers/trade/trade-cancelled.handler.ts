import { BotTradeStatus } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { MESSAGE_TYPES } from "../../../../constants/messaging.constants";
import { TRADE_INTEGRITY_WEBHOOK } from "../../../../constants/webhook.constants";
import { RobloxBlockQueueService } from "../../../roblox/roblox-block-queue.service";
import { TradeTimeoutService } from "../../../trade/trade-timeout.service";
import type { TradeCancelledMessage } from "../../schemas";
import { verifyItemsMovement } from "../../utils/inventory-verification";
import type { TradeState } from "../../websocket.types";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

/**
 * Handles trade cancellation events
 * Gets emitted when a trade is cancelled/declined
 *
 * Before cancelling, verifies whether items actually moved
 * by comparing inventory snapshots. If items moved, routes to completion instead.
 */
@Injectable()
export class TradeCancelledHandler extends BaseEventHandler<TradeCancelledMessage> {
  readonly eventName = "trade_cancelled";

  constructor(
    ctx: HandlerContext,
    private readonly robloxBlockQueueService: RobloxBlockQueueService,
    private readonly tradeTimeoutService: TradeTimeoutService,
  ) {
    super(ctx);
  }

  async handle(message: TradeCancelledMessage): Promise<void> {
    const { botId } = message;

    try {
      this.log("info", "Trade cancelled", { botId });

      const botState = this.ctx.gameSessionManager.getBotState(botId);
      const tradeState = botState?.currentTrade;
      const botTradeId = message.botTradeId ?? tradeState?.tradeId;

      if (botTradeId) {
        this.tradeTimeoutService.cancelTradeTimeout(botTradeId);
      }

      if (tradeState && botTradeId && tradeState.tradeId === botTradeId) {
        const itemsMoved = await this.checkIfItemsMoved(botId, tradeState);

        if (itemsMoved) {
          this.log(
            "info",
            "Trade integrity: items moved despite cancellation, completing trade",
            {
              botId,
              tradeId: String(botTradeId),
              userId: tradeState.userId,
            },
          );
          await this.handleAsCompletion(botId, tradeState, botTradeId);
        } else {
          await this.handleAsCancellation(botId, tradeState, botTradeId);
        }

        this.robloxBlockQueueService.addDelayedBlock(
          Number(tradeState.robloxUserId),
          botId,
        );
        return;
      }

      if (botTradeId) {
        if (tradeState && tradeState.tradeId !== botTradeId) {
          this.log(
            "info",
            "Trade state mismatch on cancellation, using message botTradeId",
            {
              botId,
              stateTradeId: String(tradeState.tradeId),
              messageBotTradeId: String(botTradeId),
            },
          );
        } else {
          this.log(
            "info",
            "No active trade state, handling cancellation via message botTradeId",
            {
              botId,
              botTradeId: String(botTradeId),
            },
          );
        }

        await this.handleAsCancellationWithoutState(botId, botTradeId);
        return;
      }

      this.log("info", "No active trade state or botTradeId for cancellation", {
        botId,
      });
    } finally {
      // 1s cooldown before re-enabling trade acceptance to prevent stale state bleed
      await new Promise((r) => setTimeout(r, 1000));
      this.ctx.gameSessionManager.clearBotTrade(botId);
      this.log("info", "Trade state cleared after handling cancelled event", {
        botId,
      });
    }
  }

  /**
   * Fetches current user inventory and compares with snapshot from trade start.
   * Returns true if items appear to have moved, false otherwise.
   * Returns false on any error (safe fallback to cancellation).
   */
  private async checkIfItemsMoved(
    botId: string,
    tradeState: TradeState,
  ): Promise<boolean> {
    try {
      const initialInventory = tradeState.gameData?.userInventory;
      if (!initialInventory || initialInventory.length === 0) {
        this.log(
          "info",
          "Trade integrity: no initial inventory snapshot, skipping verification",
          {
            botId,
            tradeId: String(tradeState.tradeId),
          },
        );
        return false;
      }

      const inventoryResponse =
        await this.ctx.gameSessionManager.getUserInventory(
          botId,
          tradeState.robloxUsername,
        );

      if (!inventoryResponse.success || !inventoryResponse.data?.items) {
        this.log(
          "info",
          "Trade integrity: failed to fetch current inventory, assuming no movement",
          {
            botId,
            tradeId: String(tradeState.tradeId),
            success: String(inventoryResponse.success),
          },
        );
        return false;
      }

      const currentInventory = inventoryResponse.data.items;

      const result = verifyItemsMovement(
        initialInventory,
        currentInventory,
        tradeState.expectedItems,
        tradeState.expectedBotItems ?? [],
      );

      this.log("info", "Trade integrity verification result", {
        botId,
        tradeId: String(tradeState.tradeId),
        itemsMoved: String(result.itemsMoved),
      });

      return result.itemsMoved;
    } catch (error) {
      this.log(
        "error",
        "Trade integrity: inventory verification failed, defaulting to cancellation",
        {
          botId,
          tradeId: String(tradeState.tradeId),
          error: error instanceof Error ? error.message : String(error),
        },
      );
      return false;
    }
  }

  /**
   * Normal cancellation flow (items did NOT move).
   */
  private async handleAsCancellation(
    botId: string,
    tradeState: TradeState,
    botTradeId: number,
  ): Promise<void> {
    const botTrade = await this.ctx.tradeService.getBotTradeById(botTradeId);
    if (!botTrade) {
      throw Error(
        `No bot trade found in the database for trade BOT TRADE ID: ${botTradeId}`,
      );
    }

    await Promise.all([
      this.ctx.tradeService.cancelEntireTrade(
        botTrade.trade.id,
        "Trade cancelled/declined",
      ),
      this.ctx.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.TRADE_CANCELLED,
        botTrade.trade.user.robloxUsername,
      ),
    ]);

    this.log("info", "Trade declined and cancelled", {
      tradeId: String(botTrade.trade.id),
      botTradeId: String(botTradeId),
      botId,
      userId: tradeState.userId,
    });
  }

  /**
   * Completion flow (items DID move despite cancellation signal).
   */
  private async handleAsCompletion(
    botId: string,
    tradeState: TradeState,
    botTradeId: number,
  ): Promise<void> {
    await Promise.all([
      this.ctx.tradeService
        .completeBotTrade(botTradeId, botId)
        .then(() => {
          this.log(
            "info",
            "Trade integrity: bot trade completed (was cancelled)",
            {
              botId,
              tradeId: String(botTradeId),
              userId: tradeState.userId,
            },
          );
        })
        .catch((error: unknown) => {
          this.log("error", "Trade integrity: failed to complete bot trade", {
            botId,
            tradeId: String(botTradeId),
            userId: tradeState.userId,
            error: error instanceof Error ? error.message : String(error),
          });
        }),
      this.fetchAndUpdateUserInventory(botId, tradeState.robloxUsername),
      this.informIfMoreTrades(tradeState, botId),
      this.ctx.notificationService.sendDiscordNotification(
        `**Trade Integrity Recovery**\n` +
          `Trade was cancelled but items moved - completed instead.\n` +
          `- **Bot Trade ID:** ${botTradeId}\n` +
          `- **Bot ID:** ${botId}\n` +
          `- **User:** ${tradeState.robloxUsername} (${tradeState.robloxUserId})\n` +
          `- **User ID:** ${tradeState.userId}`,
        TRADE_INTEGRITY_WEBHOOK,
      ),
    ]);
  }

  /**
   * Cancellation flow when in-memory state is missing.
   */
  private async handleAsCancellationWithoutState(
    botId: string,
    botTradeId: number,
  ): Promise<void> {
    const botTrade = await this.ctx.tradeService.getBotTradeById(botTradeId);
    if (!botTrade) {
      this.log("error", "No bot trade found for cancellation without state", {
        botId,
        botTradeId: String(botTradeId),
      });
      return;
    }

    const user = botTrade.trade.user;

    if (botTrade.status === BotTradeStatus.COMPLETED) {
      this.log(
        "info",
        "Ignoring cancelled event for already completed bot trade",
        {
          botId,
          botTradeId: String(botTradeId),
        },
      );
      this.robloxBlockQueueService.addDelayedBlock(
        Number(user.robloxUserId),
        botId,
      );
      return;
    }

    await Promise.all([
      this.ctx.tradeService.cancelEntireTrade(
        botTrade.trade.id,
        "Trade cancelled/declined",
      ),
      this.ctx.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.TRADE_CANCELLED,
        user.robloxUsername,
      ),
    ]);

    this.robloxBlockQueueService.addDelayedBlock(
      Number(user.robloxUserId),
      botId,
    );

    this.log("info", "Trade declined and cancelled without in-memory state", {
      tradeId: String(botTrade.trade.id),
      botTradeId: String(botTradeId),
      botId,
      userId: user.id,
    });
  }

  async validate(message: TradeCancelledMessage): Promise<boolean> {
    if (!message.botId) {
      this.log("info", "Missing botId in trade cancelled message");
      return false;
    }

    return true;
  }
}
