import {
  type BotTrade,
  BotTradeStatus,
  type Prisma,
  type Trade,
  TradeCancelReason,
  TradeStatus,
} from "@bloxswaps/database";
import type { SuccessfulRedisAllocationResult } from "@bloxswaps/redis";
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { ItemQuantityService } from "../item-quantity/item-quantity.service";
import { PrismaService } from "../prisma/prisma.service";
import { PubSubService } from "../pubsub/pubsub.service";
import { RedisService } from "../redis/redis.service";
import { TradeUtilsService } from "../trade/trade-utils.service";
import { LEG_CANCEL_TX_OPTIONS } from "./trade-cancellation.constants";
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
    const deallocation = await this.prisma.$transaction(async (tx) => {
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
      if (count === 0) return null;

      const cancelledLegIds = await this.cancelInProgressLegs(
        tx,
        trade.id,
        reason,
      );
      return this.buildDeallocationPayload(tx, cancelledLegIds);
    });

    // Race-safe: another caller already flipped the trade — skip redis side effects to avoid double-deallocating.
    if (!deallocation) return;

    await this.applyCancelSideEffects(trade, {
      releaseUserLock: true,
      deallocation,
    });
  }

  // Cancel the WHOLE trade, entered via a triggering leg: that leg plus every other in-progress leg,
  // then finalize the parent. Returns false if the triggering leg had already settled (no-op).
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
        data: { status: BotTradeStatus.CANCELLED, cancelReason: reason },
      });
      if (count === 0) return null;

      // Every other in-progress leg. The triggering leg is already CANCELLED by the update above and
      // this transaction sees its own write, so it never comes back from here — hence it is re-added
      // to cancelledLegIds by hand.
      const alsoCancelled = await this.cancelInProgressLegs(
        tx,
        trade.id,
        reason,
      );

      return {
        finalizedTrade: await this.finalizeParentIfNoLegsRemain(
          tx,
          trade.id,
          reason,
        ),
        deallocation: await this.buildDeallocationPayload(tx, [
          botTradeId,
          ...alsoCancelled,
        ]),
      };
    }, LEG_CANCEL_TX_OPTIONS);

    // Another caller already flipped the triggering leg — skip redis side effects.
    if (!cancellation) return false;

    await this.applyCancelSideEffects(trade, {
      releaseUserLock: cancellation.finalizedTrade,
      deallocation: cancellation.deallocation,
    });
    return true;
  }

  // Cancel exactly ONE leg; the parent finalizes only when no in-progress legs remain.
  // Throws Conflict if a completion won the race for this leg. Returns true when this cancel
  // finalized the whole trade (it was the last in-progress leg), false when the trade continues.
  async cancelLeg(
    trade: TradeWithBotTrades,
    botTradeId: BotTrade["id"],
    reason: TradeCancelReason,
  ): Promise<boolean> {
    if (!trade.botTrades.some((bt) => bt.id === botTradeId))
      throw new NotFoundException("Invalid trade leg");

    const cancellation = await this.prisma.$transaction(async (tx) => {
      // Serialize the "am I the last leg?" check with completeBotTrade's claim on the same parent, else both strand it IN_PROGRESS.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${trade.id}))`;

      const flippedIds = await this.cancelInProgressLegs(tx, trade.id, reason, [
        botTradeId,
      ]);
      // A completion won the race — throwing here rolls back, so no side effects run.
      if (flippedIds.length === 0)
        throw new ConflictException("Trade leg already completed");

      return {
        finalizedTrade: await this.finalizeParentIfNoLegsRemain(
          tx,
          trade.id,
          reason,
        ),
        deallocation: await this.buildDeallocationPayload(tx, flippedIds),
      };
    }, LEG_CANCEL_TX_OPTIONS);

    await this.applyCancelSideEffects(trade, {
      releaseUserLock: cancellation.finalizedTrade,
      deallocation: cancellation.deallocation,
    });
    return cancellation.finalizedTrade;
  }

  // Finalize the parent once no legs remain in progress. True means this call flipped it — unless another caller beat us to it and already released the lock.
  private async finalizeParentIfNoLegsRemain(
    tx: Prisma.TransactionClient,
    tradeId: Trade["id"],
    reason: TradeCancelReason,
  ): Promise<boolean> {
    const inProgressLegs = await tx.botTrade.count({
      where: { tradeId, status: BotTradeStatus.IN_PROGRESS },
    });
    if (inProgressLegs > 0) return false;

    const completedLegs = await tx.botTrade.count({
      where: { tradeId, status: BotTradeStatus.COMPLETED },
    });
    const finalized = await tx.trade.updateMany({
      where: { id: tradeId, status: TradeStatus.IN_PROGRESS },
      data: {
        status:
          completedLegs > 0
            ? TradeStatus.PARTIALLY_COMPLETED
            : TradeStatus.CANCELLED,
        updatedAt: new Date(),
        cancelReason: reason,
      },
    });
    return finalized.count > 0;
  }

  /**
   * Flip every in-progress leg of a trade to CANCELLED and return exactly the ones this call flipped.
   *
   * The caller's `trade` object is a pre-transaction read, so a leg that completed in between still
   * says IN_PROGRESS there. Deallocating off it would release a reservation completeBotTrade has
   * already released, and deallocate_trade.lua's floor-at-0 would then eat a *concurrent* trade's
   * reservation on the same (bot, item) — putting stock that is already spoken for back on sale.
   *
   * The UPDATE is the source of truth, never a SELECT before it: transactions run READ COMMITTED, so
   * a leg can complete between a read and a write. Postgres re-checks `status` against the freshly
   * committed row, so only legs still in progress are flipped and RETURNING yields precisely those.
   */
  private async cancelInProgressLegs(
    tx: Prisma.TransactionClient,
    tradeId: Trade["id"],
    reason: TradeCancelReason,
    legIds?: BotTrade["id"][],
  ): Promise<BotTrade["id"][]> {
    const legs = await tx.botTrade.updateManyAndReturn({
      where: {
        tradeId,
        status: BotTradeStatus.IN_PROGRESS,
        ...(legIds && { id: { in: legIds } }),
      },
      data: { status: BotTradeStatus.CANCELLED, cancelReason: reason },
      select: { id: true },
    });

    return legs.map((leg) => leg.id);
  }

  // Reverse the reservations this call actually cancelled, optionally release the user lock, and publish.
  private async applyCancelSideEffects(
    trade: TradeWithBotTrades,
    {
      releaseUserLock,
      deallocation,
    }: {
      releaseUserLock: boolean;
      deallocation: SuccessfulRedisAllocationResult["allocation"];
    },
  ): Promise<void> {
    await this.redis.deallocateTrade(deallocation);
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

  /**
   * Deallocation payload for exactly the legs the cancelling transaction flipped, read back inside
   * that transaction.
   *
   * Deliberately NOT built from the caller's `trade.botTrades`: the caller decides what to load, so a
   * leg it omitted would be cancelled and then never deallocated — and once the leg is terminal no
   * retry reaches the side effects, so that reservation is stranded forever. Reading it here means
   * the payload cannot be partial by construction.
   */
  private async buildDeallocationPayload(
    tx: Prisma.TransactionClient,
    cancelledLegIds: BotTrade["id"][],
  ): Promise<SuccessfulRedisAllocationResult["allocation"]> {
    if (cancelledLegIds.length === 0) return {};

    const legs = await tx.botTrade.findMany({
      where: { id: { in: cancelledLegIds } },
      select: {
        botId: true,
        executionOrder: true,
        items: {
          select: { itemDetailsId: true, quantity: true, tradeRole: true },
        },
      },
    });

    // The redis contract is keyed by bot, so two legs on one bot must MERGE — assigning would drop
    // the first and strand its reservation. The allocator cannot currently produce that shape
    // (allocate_trade.lua keys botAllocations by botId, so persist-trade writes one leg per bot) and
    // no @@unique enforces it, so merge rather than depend on it.
    const payload: SuccessfulRedisAllocationResult["allocation"] = {};
    for (const leg of legs) {
      const items = leg.items.map((item) => ({
        itemDetailsId: item.itemDetailsId,
        quantity: item.quantity,
        tradeRole: item.tradeRole,
      }));

      const existing = payload[leg.botId];
      payload[leg.botId] = existing
        ? { ...existing, items: [...existing.items, ...items] }
        : { executionOrder: leg.executionOrder, items };
    }

    return payload;
  }
}
