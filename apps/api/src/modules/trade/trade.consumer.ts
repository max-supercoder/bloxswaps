import { CLEANUP_TRADE_JOB_CONCURRENCY } from "@api/src/modules/trade/trade.constants";
import {
  BotTradeStatus,
  TradeCancelReason,
  TradeStatus,
} from "@bloxswaps/database";
import { Processor, WorkerHost } from "@nestjs/bullmq";
import { ItemService } from "../item/item.service";
import { PrismaService } from "../prisma/prisma.service";
import { RedisService } from "../redis/redis.service";
import { TradeService } from "./trade.service";
import { TradeCleanupJob, TradeJob } from "./trade.types";
import { TradeUtilsService } from "./trade-utils.service";

// Concurrency here effectively limits this cleanup job to taking up 5 connections in the DB connection pool at any given time
@Processor("trade", { concurrency: CLEANUP_TRADE_JOB_CONCURRENCY })
export class TradeConsumer extends WorkerHost {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly tradeService: TradeService,
    private readonly itemService: ItemService,
    private readonly tradeUtils: TradeUtilsService,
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
      include: { botTrades: { include: { items: true } } },
    });

    // Don't want to retry this job if there is no trade matching the given ID
    if (!trade) return;

    // If any of the bot trades for this expired trade were completed
    const hasCompletedBotTrades = trade.botTrades.some(
      (botTrade) => botTrade.status === BotTradeStatus.COMPLETED,
    );

    // Update overall trade status based on whether any of the bot trades were completed
    const { count } = await this.prisma.trade.updateMany({
      where: {
        id: tradeId,
        status: TradeStatus.IN_PROGRESS,
      },
      data: {
        status: hasCompletedBotTrades
          ? TradeStatus.PARTIALLY_COMPLETED
          : TradeStatus.CANCELLED,
        cancelReason: TradeCancelReason.TRADE_EXPIRED,
      },
    });

    // If another consumer has already updated this trade status, we shouldn't decrement available quantities or need to update bot trade statuses
    if (!count) return;

    // Cancel all in-progress bot trades for this expired trade
    await this.prisma.botTrade.updateMany({
      where: { tradeId: tradeId, status: BotTradeStatus.IN_PROGRESS },
      data: { status: BotTradeStatus.CANCELLED },
    });

    // Deallocate trade
    await this.redis.client.deallocateTrade(
      this.tradeService.tradeToDeallocationPayload(trade),
    );

    await this.itemService.publishItemQuantities(
      this.tradeUtils.getTradeItemDetailsIds(trade),
    );
  }
}
