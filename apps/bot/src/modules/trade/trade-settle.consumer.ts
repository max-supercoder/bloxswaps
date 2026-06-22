import { RedisService } from "@bloxswaps/nest";
import { OnWorkerEvent, Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { sendDiscordNotification } from "../../common/utils/discord-notification";
import { TRADE_SETTLE_QUEUE_NAME } from "../../constants/trade.constants";
import { TRADE_INTEGRITY_WEBHOOK } from "../../constants/webhook.constants";
import type { TradeSettleJob } from "./trade-settle.types";

@Processor(TRADE_SETTLE_QUEUE_NAME)
export class TradeSettleConsumer extends WorkerHost {
  private readonly logger = new Logger(TradeSettleConsumer.name);

  constructor(private readonly redis: RedisService) {
    super();
  }

  async process(job: TradeSettleJob): Promise<void> {
    const { applied } = await this.redis.applyBotTradeSettlement(job.data);
    if (!applied)
      this.logger.debug(
        `Settlement for bot trade ${job.data.botTradeId} already applied — marker hit`,
      );
  }

  // Alert only after the last retry — bullmq fires "failed" on every attempt.
  @OnWorkerEvent("failed")
  onFailed(job: TradeSettleJob, error: Error): void {
    const maxAttempts = job.opts.attempts ?? 1;
    if (job.attemptsMade < maxAttempts) return;

    this.logger.error(
      `Settle job exhausted retries for bot trade ${job.data.botTradeId}`,
      error,
    );
    sendDiscordNotification(
      [
        "**WARNING: Redis Settle Job Failed (final)**",
        `- **Bot ID:** ${job.data.botId}`,
        `- **Bot Trade ID:** ${job.data.botTradeId}`,
        `- **Attempts:** ${job.attemptsMade}/${maxAttempts}`,
        `- **Error:** ${error.message}`,
      ].join("\n"),
      TRADE_INTEGRITY_WEBHOOK,
    );
  }
}
