import {
  BotTradeStatus,
  TradeCancelReason,
  TradeStatus,
} from "@bloxswaps/database";
import type { SuccessfulRedisAllocationResult } from "@bloxswaps/redis";
import { Injectable } from "@nestjs/common";
import { ItemQuantityService } from "../item-quantity/item-quantity.service";
import type { ItemQuantitySource } from "../item-quantity/item-quantity.types";
import { PrismaService } from "../prisma/prisma.service";
import { RedisService } from "../redis/redis.service";
import type {
  CancelTradeOptions,
  TradeWithBotTrades,
} from "./trade-cancellation.types";

@Injectable()
export class TradeCancellationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly itemQuantityService: ItemQuantityService,
  ) {}

  /**
   * Cancel a trade end-to-end:
   *   1. Mark in-progress bot trades and the trade itself as cancelled in the DB.
   *   2. Reverse redis allocation reservations for any still-in-progress bot trades.
   *   3. Publish updated quantity events for the items the trade touched.
   *
   * `items` must include every itemDetails the trade touched (caller fetches these
   * however they want — directly or via cache).
   */
  async cancelTrade(
    trade: TradeWithBotTrades,
    items: ItemQuantitySource[],
    {
      status = TradeStatus.CANCELLED,
      reason = TradeCancelReason.USER_CANCELLED,
    }: CancelTradeOptions = {},
  ): Promise<void> {
    await Promise.all([
      this.prisma.botTrade.updateMany({
        where: {
          id: { in: trade.botTrades.map((bt) => bt.id) },
          status: BotTradeStatus.IN_PROGRESS,
        },
        data: { status: BotTradeStatus.CANCELLED },
      }),
      this.prisma.trade.updateMany({
        where: {
          status: TradeStatus.IN_PROGRESS,
          id: trade.id,
        },
        data: {
          status,
          updatedAt: new Date(),
          cancelReason: reason,
        },
      }),
    ]);

    await this.redis.deallocateTrade(this.tradeToDeallocationPayload(trade));
    await this.itemQuantityService.publishQuantities(items);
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
