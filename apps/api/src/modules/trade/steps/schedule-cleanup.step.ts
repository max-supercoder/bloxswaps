import { TRADE_CLEANUP_QUEUE_NAME, tradeCleanupJobId } from "@bloxswaps/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Injectable } from "@nestjs/common";
import { Queue } from "bullmq";
import {
  TRADE_CLEANUP_BASE_EXPIRY_MS,
  TRADE_CLEANUP_JITTER_MS,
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
    @InjectQueue(TRADE_CLEANUP_QUEUE_NAME)
    private readonly tradeQueue: Queue<TradeCleanupJobData>,
  ) {
    super();
  }

  async execute(
    input: PersistTradeInput & { trade: CreatedTrade },
  ): Promise<PersistTradeInput & { trade: CreatedTrade }> {
    await this.tradeQueue.add(
      "cleanup",
      { tradeId: input.trade.id },
      {
        jobId: tradeCleanupJobId(input.trade.id),
        delay:
          TRADE_CLEANUP_BASE_EXPIRY_MS +
          Math.floor(Math.random() * TRADE_CLEANUP_JITTER_MS),
        backoff: TRADE_CLEANUP_JOB_BACKOFF_MS,
        attempts: Number.MAX_SAFE_INTEGER,
        removeOnComplete: true,
      },
    );
    return input;
  }
}
