import { CLEANUP_TRADE_JOB_CONCURRENCY } from "@api/src/modules/trade/trade.constants";
import { TRADE_CLEANUP_QUEUE_NAME } from "@bloxswaps/common";
import {
  BotTradeStatus,
  TradeCancelReason,
  TradeStatus,
} from "@bloxswaps/database";
import { PrismaService, TradeCancellationService } from "@bloxswaps/nest";
import { Processor, WorkerHost } from "@nestjs/bullmq";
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
  async process(job: TradeJob): Promise<void> {
    switch (job.name) {
      case "cleanup":
        return this.processTradeCleanupJob(job);
    }
  }

  /**
   * Process a trade cleanup job. Jobs are added to this queue with an expiry timeout when they are created.
   * A trade needs to be cleaned up if it is still in progress past when we intended it to be (when this job fires).
   */
  async processTradeCleanupJob(tradeCleanupJob: TradeCleanupJob) {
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
}
