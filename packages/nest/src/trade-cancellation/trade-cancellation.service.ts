import {
  BotTradeStatus,
  TradeCancelReason,
  TradeStatus,
} from "@bloxswaps/database";
import type { SuccessfulRedisAllocationResult } from "@bloxswaps/redis";
import { Injectable, Logger } from "@nestjs/common";
import { ItemQuantityService } from "../item-quantity/item-quantity.service";
import { PrismaService } from "../prisma/prisma.service";
import { PubSubService } from "../pubsub/pubsub.service";
import { RedisService } from "../redis/redis.service";
import { TradeUtilsService } from "../trade/trade-utils.service";
import type {
  CancelTradeOptions,
  TradeWithBotTrades,
} from "./trade-cancellation.types";

@Injectable()
export class TradeCancellationService {
  private readonly logger = new Logger(TradeCancellationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly itemQuantityService: ItemQuantityService,
    private readonly tradeUtils: TradeUtilsService,
    private readonly pubSub: PubSubService,
  ) {}

  /**
   * Cancel a trade end-to-end:
   *   1. Mark in-progress bot trades and the trade itself as cancelled in the DB.
   *   2. Reverse redis allocation reservations for any still-in-progress bot trades.
   *   3. Publish updated quantity events for the items the trade touched.
   *
   * The trade must be loaded with bot trades, items, and itemDetails so we can
   * derive the affected items for the publish step without an extra fetch.
   */
  async cancelTrade(
    trade: TradeWithBotTrades,
    {
      status = TradeStatus.CANCELLED,
      reason = TradeCancelReason.USER_CANCELLED,
    }: CancelTradeOptions = {},
  ): Promise<void> {
    // Parent and child flips commit together so a crash mid-call can't orphan bot trades on a terminal parent.
    const tradeCancelled = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.trade.updateMany({
        where: {
          status: TradeStatus.IN_PROGRESS,
          id: trade.id,
        },
        data: {
          status,
          updatedAt: new Date(),
          cancelReason: reason,
        },
      });
      if (count === 0) return false;

      await tx.botTrade.updateMany({
        where: {
          id: { in: trade.botTrades.map((bt) => bt.id) },
          status: BotTradeStatus.IN_PROGRESS,
        },
        data: { status: BotTradeStatus.CANCELLED },
      });
      return true;
    });

    // Race-safe: another caller already flipped the trade — skip redis side effects to avoid double-deallocating.
    if (!tradeCancelled) return;

    await this.redis.deallocateTrade(this.tradeToDeallocationPayload(trade));
    await this.redis.releaseUserTradeLock(trade.userId);
    this.itemQuantityService
      .publishQuantities(this.tradeUtils.getTradeItemDetails(trade))
      .catch((error) =>
        this.logger.error("Failed to publish item quantities", error),
      );
    this.pubSub
      .publish("trade:status", { tradeId: trade.id, userId: trade.userId })
      .catch((error) =>
        this.logger.error("Failed to publish trade:status", error),
      );
  }

  /**
   * Build the deallocation payload from a trade — only includes bot trades still
   * in progress. Bot trades that already completed shouldn't have their reservations
   * reversed.
   */
  tradeToDeallocationPayload(
    trade: TradeWithBotTrades,
  ): SuccessfulRedisAllocationResult["allocation"] {
    const payload: SuccessfulRedisAllocationResult["allocation"] = {};

    for (const botTrade of trade.botTrades) {
      if (botTrade.status === BotTradeStatus.IN_PROGRESS) {
        payload[botTrade.botId] = {
          executionOrder: botTrade.executionOrder,
          items: botTrade.items.map((item) => ({
            itemDetailsId: item.itemDetailsId,
            quantity: item.quantity,
            tradeRole: item.tradeRole,
          })),
        };
      }
    }

    return payload;
  }
}
