import {
  CLEANUP_TRADE_JOB_CONCURRENCY,
  TRADE_CLEANUP_MAX_LIFESPAN_MS,
  TRADE_CLEANUP_STEP_MS,
} from "@api/src/modules/trade/trade.constants";
import { TRADE_CLEANUP_QUEUE_NAME } from "@bloxswaps/common";
import {
  type BotTrade,
  BotTradeStatus,
  type Trade,
  TradeCancelReason,
  TradeStatus,
} from "@bloxswaps/database";
import { PrismaService, TradeCancellationService } from "@bloxswaps/nest";
import { Processor, WorkerHost } from "@nestjs/bullmq";
import { DelayedError } from "bullmq";
import { TradeCleanupJob, TradeJob } from "./trade.types";

// Concurrency here effectively limits this cleanup job to taking up 5 connections in the DB connection pool at any given time
@Processor(TRADE_CLEANUP_QUEUE_NAME, {
  concurrency: CLEANUP_TRADE_JOB_CONCURRENCY,
})
export class TradeConsumer extends WorkerHost {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tradeCancellation: TradeCancellationService,
  ) {
    super();
  }

  /**
   * Process a job from the trade job queue.
   */
  async process(job: TradeJob, token?: string): Promise<void> {
    switch (job.name) {
      case "cleanup":
        return this.processTradeCleanupJob(job, token);
    }
  }

  /**
   * Process a trade cleanup job. Jobs are added to this queue with an expiry timeout when they are created.
   * A trade needs to be cleaned up if it is still in progress past when we intended it to be (when this job fires).
   */
  async processTradeCleanupJob(
    tradeCleanupJob: TradeCleanupJob,
    token?: string,
  ) {
    const { tradeId } = tradeCleanupJob.data;

    // First retrieve the trade information if it still needs to be cleaned up
    const trade = await this.prisma.trade.findFirst({
      // Still filter by in progress because trade could have been completed  or cancelled manually
      where: { id: tradeId, status: TradeStatus.IN_PROGRESS },
      include: {
        botTrades: {
          include: { items: { include: { itemDetails: true } } },
        },
      },
    });

    // Don't want to retry this job if there is no trade matching the given ID
    if (!trade) return;

    // Still actively settling legs? Re-arm the cleanup instead of force-expiring the remaining legs — but
    // never past the absolute deadline (start + max lifespan), so a run always lands there to expire it.
    if (token && (await this.isActivelyProgressing(trade))) {
      const deadline =
        trade.createdAt.getTime() + TRADE_CLEANUP_MAX_LIFESPAN_MS;
      await tradeCleanupJob.moveToDelayed(
        Math.min(deadline, Date.now() + TRADE_CLEANUP_STEP_MS),
        token,
      );
      throw new DelayedError();
    }

    const hasCompletedBotTrades = trade.botTrades.some(
      (botTrade) => botTrade.status === BotTradeStatus.COMPLETED,
    );

    await this.tradeCancellation.cancelTrade(trade, {
      status: hasCompletedBotTrades
        ? TradeStatus.PARTIALLY_COMPLETED
        : TradeStatus.CANCELLED,
      reason: TradeCancelReason.TRADE_EXPIRED,
    });
  }

  private async isActivelyProgressing(trade: {
    createdAt: Trade["createdAt"];
    botTrades: Pick<BotTrade, "id" | "status">[];
  }): Promise<boolean> {
    if (Date.now() - trade.createdAt.getTime() >= TRADE_CLEANUP_MAX_LIFESPAN_MS)
      return false;

    const hasRemainingLegs = trade.botTrades.some(
      (bt) => bt.status === BotTradeStatus.IN_PROGRESS,
    );
    if (!hasRemainingLegs) return false;

    // Query by leg ids to use the (bot_trade_id, reason) index, not a trade_id scan.
    const lastSettlement = await this.prisma.siteBalanceTransaction.findFirst({
      where: { botTradeId: { in: trade.botTrades.map((bt) => bt.id) } },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });

    return (
      lastSettlement !== null &&
      Date.now() - lastSettlement.createdAt.getTime() < TRADE_CLEANUP_STEP_MS
    );
  }
}
