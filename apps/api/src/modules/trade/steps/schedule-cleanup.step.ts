import { InjectQueue } from "@nestjs/bullmq";
import { Injectable } from "@nestjs/common";
import { Queue } from "bullmq";
import {
  TRADE_CLEANUP_BASE_DELAY_MS,
  TRADE_CLEANUP_BOT_THRESHOLD,
  TRADE_CLEANUP_DELAY_PER_BOT_MS,
  TRADE_CLEANUP_JOB_BACKOFF_MS,
} from "../trade.constants";
import { TradeStep } from "../trade.step";
import {
  CreatedTrade,
  PersistTradeInput,
  TradeCleanupJobData,
} from "../trade.types";

@Injectable()
export class ScheduleCleanupStep extends TradeStep<
  PersistTradeInput & { trade: CreatedTrade },
  PersistTradeInput & { trade: CreatedTrade }
> {
  constructor(
    @InjectQueue("trade")
    private readonly tradeQueue: Queue<TradeCleanupJobData>,
  ) {
    super();
  }

  async execute(
    input: PersistTradeInput & { trade: CreatedTrade },
  ): Promise<PersistTradeInput & { trade: CreatedTrade }> {
    const extraBots = Math.max(
      0,
      input.trade.botTrades.length - TRADE_CLEANUP_BOT_THRESHOLD,
    );
    const delay =
      TRADE_CLEANUP_BASE_DELAY_MS + extraBots * TRADE_CLEANUP_DELAY_PER_BOT_MS;

    await this.tradeQueue.add(
      "cleanup",
      { tradeId: input.trade.id },
      {
        jobId: `cleanup-${input.trade.id}`,
        delay,
        backoff: TRADE_CLEANUP_JOB_BACKOFF_MS,
        attempts: Number.MAX_SAFE_INTEGER,
        removeOnComplete: true,
      },
    );
    return input;
  }
}
