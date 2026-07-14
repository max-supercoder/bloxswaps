import {
  type BotTrade,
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
import { CANCEL_FROM_LEG_TX_OPTIONS } from "./trade-cancellation.constants";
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

    await this.applyCancelSideEffects(trade, { releaseUserLock: true });
  }

  // Cancel the triggering leg plus every other in-progress leg, then finalize the parent. Returns false if the leg had already settled.
  async cancelTradeFromLeg(
    trade: TradeWithBotTrades,
    botTradeId: BotTrade["id"],
    reason: TradeCancelReason,
  ): Promise<boolean> {
    if (!trade.botTrades.some((bt) => bt.id === botTradeId)) return false;

    const cancellation = await this.prisma.$transaction(async (tx) => {
      // Serialize the "am I the last leg?" check with completeBotTrade's claim on the same parent, else both strand it IN_PROGRESS.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${trade.id}))`;

      // Triggering leg — no-op if a completion beat us to it, so it can't cancel the rest.
      const { count } = await tx.botTrade.updateMany({
        where: { id: botTradeId, status: BotTradeStatus.IN_PROGRESS },
        data: { status: BotTradeStatus.CANCELLED },
      });
      if (count === 0) return null;

      // Every other in-progress leg. Legs run in the order the user walks into each bot, NOT in
      // executionOrder, so cancelling only the *following* ones stranded any leg they hadn't reached:
      // the trade stayed IN_PROGRESS, ignored every cancel, and could only die by expiry. Abandoning
      // one leg abandons them all. A leg a completion already claimed is COMPLETED, so the status
      // filter skips it, and a completion landing later still promotes the parent (claimParentFinalize).
      await tx.botTrade.updateMany({
        where: {
          tradeId: trade.id,
          id: { not: botTradeId },
          status: BotTradeStatus.IN_PROGRESS,
        },
        data: { status: BotTradeStatus.CANCELLED },
      });

      // No leg can remain in progress now, so this call always finalizes the parent — unless another
      // caller finalized it first, in which case that caller owns (and already released) the user lock.
      const completedLegs = await tx.botTrade.count({
        where: { tradeId: trade.id, status: BotTradeStatus.COMPLETED },
      });
      const finalized = await tx.trade.updateMany({
        where: { id: trade.id, status: TradeStatus.IN_PROGRESS },
        data: {
          status:
            completedLegs > 0
              ? TradeStatus.PARTIALLY_COMPLETED
              : TradeStatus.CANCELLED,
          updatedAt: new Date(),
          cancelReason: reason,
        },
      });
      return { ownsUserLock: finalized.count > 0 };
    }, CANCEL_FROM_LEG_TX_OPTIONS);

    // Another caller already flipped the triggering leg — skip redis side effects.
    if (!cancellation) return false;

    await this.applyCancelSideEffects(trade, {
      releaseUserLock: cancellation.ownsUserLock,
    });
    return true;
  }

  // Reverse reservations for every in-progress leg, optionally release the user lock, and publish.
  private async applyCancelSideEffects(
    trade: TradeWithBotTrades,
    { releaseUserLock }: { releaseUserLock: boolean },
  ): Promise<void> {
    await this.redis.deallocateTrade(this.tradeToDeallocationPayload(trade));
    if (releaseUserLock) await this.redis.releaseUserTradeLock(trade.userId);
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

  // Deallocation payload for every in-progress leg; completed legs keep their reservations.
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
