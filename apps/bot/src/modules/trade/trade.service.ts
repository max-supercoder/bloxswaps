import { PROGRESS_GOALS } from "@bloxswaps/common";
import {
  type Bot,
  BotTradeStatus,
  Prisma,
  SiteBalanceTransactionReason,
  type Trade,
  TradeCancelReason,
  TradeRole,
  TradeStatus,
} from "@bloxswaps/database";
import {
  PrismaService,
  PubSubService,
  RedisService,
  TradeCancellationService,
} from "@bloxswaps/nest";
import { InjectQueue } from "@nestjs/bullmq";
import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { Queue } from "bullmq";
import { Decimal } from "decimal.js";
import { sendDiscordNotification } from "../../common/utils/discord-notification";
import {
  AFFILIATE_COMMISSION_RATE,
  TRADE_COMPLETION_RETRY_DELAYS_MS,
  TRADE_COMPLETION_TX_MAX_WAIT_MS,
  TRADE_COMPLETION_TX_TIMEOUT_MS,
  TRADE_JOINED_TTL_MS,
  TRADE_SETTLE_JOB_ATTEMPTS,
  TRADE_SETTLE_JOB_BACKOFF_MS,
  TRADE_SETTLE_QUEUE_NAME,
} from "../../constants/trade.constants";
import { TRADE_INTEGRITY_WEBHOOK } from "../../constants/webhook.constants";
import type {
  BotTradeWithAllRelations,
  TradeCompleteData,
  TradeWithAllRelations,
} from "./trade.types";
import type { TradeSettleJobData } from "./trade-settle.types";

const TRANSIENT_PRISMA_ERROR_CODES = new Set([
  "P2024", // Timed out fetching a connection from the pool
  "P2028", // Transaction API error (incl. "Transaction already closed")
  "P2034", // Write conflict / deadlock
]);

// Fallback for cases where Prisma surfaces a transient txn error as an Unknown
// rather than Known error (has happened across minor versions). Kept narrow.
const TRANSIENT_PRISMA_ERROR_MESSAGES = [
  "Transaction already closed",
  "Transaction not found",
];

function isTransientPrismaError(error: unknown): boolean {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    TRANSIENT_PRISMA_ERROR_CODES.has(error.code)
  )
    return true;
  if (error instanceof Prisma.PrismaClientUnknownRequestError)
    return TRANSIENT_PRISMA_ERROR_MESSAGES.some((msg) =>
      error.message.includes(msg),
    );
  return false;
}

@Injectable()
export class TradeService implements OnModuleInit {
  private readonly logger = new Logger(TradeService.name);

  private readonly tradeStatusLocks = new Map<string, Promise<void>>();

  // Users known to have crossed the highest PROGRESS_GOALS threshold.
  // Members skip the per-trade aggregate + goal check — no more bonuses possible.
  private readonly maxedAffiliateUserIds = new Set<string>();

  private readonly tradeInclude = {
    botTrades: {
      include: {
        items: {
          include: {
            itemDetails: true,
            price: true,
            botTrade: true,
          },
        },
      },
      orderBy: { executionOrder: "asc" as const },
    },
    affiliateTrade: true,
    user: {
      include: {
        appliedAffiliateCode: true,
      },
    },
  } as const;

  private readonly botTradeInclude = {
    trade: {
      include: {
        user: true,
      },
    },
    items: {
      include: {
        itemDetails: true,
        price: true,
      },
    },
  } as const;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly tradeCancellationService: TradeCancellationService,
    private readonly pubSub: PubSubService,
    @InjectQueue(TRADE_SETTLE_QUEUE_NAME)
    private readonly tradeSettleQueue: Queue<
      TradeSettleJobData,
      void,
      "settle"
    >,
  ) {}

  async markTradeJoined(tradeId: Trade["id"]) {
    await this.redis.markTradeJoined(tradeId, TRADE_JOINED_TTL_MS);
  }

  async onModuleInit() {
    const maxGoal = PROGRESS_GOALS[PROGRESS_GOALS.length - 1].amount;
    const rows = await this.prisma.$queryRaw<{ user_id: string }[]>`
      SELECT user_id FROM affiliate_trade
      GROUP BY user_id
      HAVING SUM(trade_give_value) >= ${maxGoal}
    `;
    for (const { user_id } of rows) this.maxedAffiliateUserIds.add(user_id);
    this.logger.log(
      `Loaded ${this.maxedAffiliateUserIds.size} maxed affiliate users into cache`,
    );
  }

  private async acquireTradeLock(tradeId: string): Promise<() => void> {
    let release: (() => void) | undefined;
    const prev = this.tradeStatusLocks.get(tradeId) || Promise.resolve();
    const lock = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.tradeStatusLocks.set(
      tradeId,
      prev.then(() => lock),
    );
    return prev.then(() => {
      if (!release) {
        throw new Error(
          `Trade lock release callback was not initialized for ${tradeId}`,
        );
      }

      return release;
    });
  }

  private resolveTradeStatusReason(
    currentReason: TradeCancelReason | null | undefined,
    nextStatus: TradeStatus,
    nextReason?: TradeCancelReason,
  ): TradeCancelReason | undefined {
    if (
      nextStatus !== TradeStatus.CANCELLED &&
      nextStatus !== TradeStatus.PARTIALLY_COMPLETED
    )
      return nextReason;
    if (!nextReason) return currentReason ?? undefined;
    if (nextReason === TradeCancelReason.DECLINED_IN_GAME)
      return currentReason ?? nextReason;
    return nextReason;
  }

  /**
   * Retry on transient Prisma failures only: pool timeout (P2024), interactive-txn
   * expiry (P2028, e.g. "Transaction already closed"), and write conflicts / deadlocks (P2034).
   *
   * **Caller contract:** `operation` MUST be idempotent — it can run more than once
   * if a prior attempt's commit succeeded but the client failed to observe the ack.
   * Guard writes with status checks or unique constraints before calling.
   */
  private async withIdempotentTxnRetry<T>(
    operation: () => Promise<T>,
  ): Promise<T> {
    const maxAttempts = TRADE_COMPLETION_RETRY_DELAYS_MS.length + 1;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        if (attempt === maxAttempts - 1 || !isTransientPrismaError(error))
          throw error;
        const delayMs = TRADE_COMPLETION_RETRY_DELAYS_MS[attempt];
        this.logger.warn(
          `Transient Prisma error (attempt ${attempt + 1}/${maxAttempts}), retrying in ${delayMs}ms: ${error instanceof Error ? error.message : String(error)}`,
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
    throw new Error("withIdempotentTxnRetry: unreachable");
  }

  /**
   * Mark current bot's trade as completed; if all botTrades completed, complete parent trade
   */
  async completeBotTrade(botTradeId: number, botId: Bot["id"]) {
    // Read outside the txn — stable data, no need to hold a connection for it.
    const botTrade = await this.prisma.botTrade.findFirst({
      where: { id: botTradeId, botId },
      include: { items: { include: { price: true } }, trade: true },
    });
    if (!botTrade)
      throw new Error(
        `Bot trade not found for bot ${botId} and bot trade id ${botTradeId}`,
      );

    const parent = botTrade.trade;
    const givenItemsValue = botTrade.items
      .filter((i) => i.tradeRole === TradeRole.USER)
      .reduce(
        (acc, i) => acc.plus(new Decimal(i.price.buyPrice).times(i.quantity)),
        new Decimal(0),
      );
    const receivedItemsValue = botTrade.items
      .filter((i) => i.tradeRole === TradeRole.APP)
      .reduce(
        (acc, i) => acc.plus(new Decimal(i.price.sellPrice).times(i.quantity)),
        new Decimal(0),
      );
    const net = givenItemsValue
      .minus(receivedItemsValue)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    // Three writes, atomic. Retried on transient Prisma errors. The status guard
    // makes this idempotent — a duplicate event/retry returns null and the
    // post-commit work below is skipped. Returns the new balance so it can be
    // published after the commit.
    const endingSiteBalance = await this.withIdempotentTxnRetry(() =>
      this.prisma.$transaction(
        async (tx) => {
          const updated = await tx.botTrade.updateMany({
            where: {
              id: botTrade.id,
              status: { not: BotTradeStatus.COMPLETED },
            },
            data: { status: BotTradeStatus.COMPLETED },
          });
          if (updated.count === 0) return null;

          // Denormalize the completion onto this trade's items so volume queries
          // can filter on trade_item.completed without joining bot_trade.
          await tx.tradeItem.updateMany({
            where: { botTradeId: botTrade.id },
            data: { completed: true },
          });

          this.logger.log(
            `Net value for bot trade ${botTrade.id}: ${net.toString()}`,
          );

          const { siteBalance: endingSiteBalance } = await tx.user.update({
            where: { id: parent.userId },
            data: { siteBalance: { increment: net } },
          });

          await tx.siteBalanceTransaction.create({
            data: {
              userId: parent.userId,
              amount: net,
              startingSiteBalance: endingSiteBalance
                .minus(net)
                .toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
              endingSiteBalance,
              tradeId: botTrade.tradeId,
              botTradeId: botTrade.id,
              reason: SiteBalanceTransactionReason.TRADE,
            },
          });

          return endingSiteBalance;
        },
        {
          maxWait: TRADE_COMPLETION_TX_MAX_WAIT_MS,
          timeout: TRADE_COMPLETION_TX_TIMEOUT_MS,
        },
      ),
    );

    // Skip side-effects on duplicate events — settleTradeItemQuantitiesOnComplete is not idempotent.
    if (!endingSiteBalance) return { success: true };

    // Publish post-commit so a rolled-back balance is never announced. Best-effort:
    // a publish failure must never abort the settle-job enqueue below.
    this.pubSub
      .publish("balance:update", {
        userId: parent.userId,
        siteBalance: endingSiteBalance.toString(),
      })
      .catch((error) =>
        this.logger.error("Failed to publish balance:update", error),
      );

    // Compute parent-completion intent post-commit; consumers below are the only readers.
    const incompleteBotTradesCount = await this.prisma.botTrade.count({
      where: { tradeId: parent.id, status: { not: BotTradeStatus.COMPLETED } },
    });

    if (incompleteBotTradesCount === 0) {
      await this.updateTradeStatus({
        id: parent.id,
        status: TradeStatus.COMPLETED,
      });
      await this.redis.releaseUserTradeLock(parent.userId);
    } else {
      // Recovery (CANCELLED parent + late completion): promote only if still
      // CANCELLED so we never demote a parent that's already COMPLETED or PARTIALLY_COMPLETED.
      await this.prisma.trade.updateMany({
        where: { id: parent.id, status: TradeStatus.CANCELLED },
        data: { status: TradeStatus.PARTIALLY_COMPLETED },
      });
      // This leg's bot_trade flipped to COMPLETED — announce per-leg progress so
      // multi-leg clients refresh and can advance to the next bot.
      this.pubSub
        .publish("trade:status", {
          tradeId: parent.id,
          userId: parent.userId,
        })
        .catch((error) =>
          this.logger.error("Failed to publish trade:status", error),
        );
    }

    // Decoupled from the event queue so a slow redis can't stall the handler,
    // but enqueued (not fire-and-forget) so a process crash between commit and
    // settle doesn't silently leak phantom items in bot:*:inventory. Idempotency
    // is enforced inside apply_settlement.lua via a marker key.
    await this.enqueueSettleJob({
      botTradeId: botTrade.id,
      botId,
      items: botTrade.items.map((i) => ({
        itemDetailsId: i.itemDetailsId,
        quantity: i.quantity,
        tradeRole: i.tradeRole,
      })),
      deallocate: botTrade.status === BotTradeStatus.IN_PROGRESS,
    });

    return { success: true };
  }

  /**
   * Enqueue the post-completion redis settlement. Enqueue failures (redis
   * unreachable) are swallowed + alerted — the DB is already consistent and
   * propagating would misattribute the failure as a DB settlement issue.
   */
  private async enqueueSettleJob(data: TradeSettleJobData): Promise<void> {
    try {
      await this.tradeSettleQueue.add("settle", data, {
        jobId: `settle-${data.botTradeId}`,
        attempts: TRADE_SETTLE_JOB_ATTEMPTS,
        backoff: { type: "exponential", delay: TRADE_SETTLE_JOB_BACKOFF_MS },
        removeOnComplete: true,
        removeOnFail: 100,
      });
    } catch (error: unknown) {
      this.logger.error(`Failed to enqueue settle job`, {
        botId: data.botId,
        botTradeId: data.botTradeId,
        error,
      });
      sendDiscordNotification(
        [
          "**WARNING: Redis Settle Enqueue Failed**",
          `- **Bot ID:** ${data.botId}`,
          `- **Bot Trade ID:** ${data.botTradeId}`,
          `- **Error:** ${error instanceof Error ? error.message : String(error)}`,
        ].join("\n"),
        TRADE_INTEGRITY_WEBHOOK,
      );
    }
  }

  /**
   * Cancel the parent trade and mark all children botTrades as CANCELLED.
   * Delegates to the shared TradeCancellationService — it handles the postgres
   * status updates, redis deallocation, and quantity publish in one step.
   */
  async cancelEntireTrade(tradeId: string, cancelReason?: TradeCancelReason) {
    const trade = await this.prisma.trade.findUnique({
      where: { id: tradeId },
      include: {
        botTrades: {
          include: { items: { include: { itemDetails: true } } },
        },
      },
    });
    if (!trade) return { success: true, cancelledCount: 0 };

    const inProgressCount = trade.botTrades.filter(
      (bt) => bt.status === BotTradeStatus.IN_PROGRESS,
    ).length;
    if (inProgressCount === 0) return { success: true, cancelledCount: 0 };

    const completedCount = trade.botTrades.filter(
      (bt) => bt.status === BotTradeStatus.COMPLETED,
    ).length;
    const targetStatus =
      completedCount > 0
        ? TradeStatus.PARTIALLY_COMPLETED
        : TradeStatus.CANCELLED;

    await this.tradeCancellationService.cancelTrade(trade, {
      status: targetStatus,
      reason: cancelReason ?? TradeCancelReason.USER_CANCELLED,
    });

    return { success: true, cancelledCount: inProgressCount };
  }

  /**
   * Get a parent trade by id
   * @param tradeId Trade ID
   * @param inProgressOnly Only return if status is IN_PROGRESS
   */
  async getTradeById(
    tradeId: string,
    inProgressOnly = false,
  ): Promise<TradeWithAllRelations | null> {
    if (inProgressOnly) {
      const trade = await this.prisma.trade.findFirst({
        where: { id: tradeId, status: TradeStatus.IN_PROGRESS },
        include: this.tradeInclude,
      });
      return trade;
    }
    const trade = await this.prisma.trade.findUnique({
      where: { id: tradeId },
      include: this.tradeInclude,
    });
    return trade;
  }

  /**
   * Get a bot trade by id
   * @param botTradeId Bot trade ID
   * @param inProgressOnly Only return if status is IN_PROGRESS
   */
  async getBotTradeById(
    botTradeId: number,
    inProgressOnly = false,
  ): Promise<BotTradeWithAllRelations | null> {
    if (inProgressOnly) {
      const botTrade = await this.prisma.botTrade.findFirst({
        where: { id: botTradeId, status: BotTradeStatus.IN_PROGRESS },
        include: this.botTradeInclude,
      });
      return botTrade;
    }
    const botTrade = await this.prisma.botTrade.findUnique({
      where: { id: botTradeId },
      include: this.botTradeInclude,
    });
    return botTrade;
  }

  /**
   * Find non-completed bot trades for a given bot and roblox user.
   * Returns all candidates (IN_PROGRESS and CANCELLED) so the caller
   * can decide whether identity is unambiguous before recovering.
   */
  async getBotTradesByUser(
    botId: string,
    robloxUserId: string,
  ): Promise<BotTradeWithAllRelations[]> {
    return this.prisma.botTrade.findMany({
      where: {
        botId,
        status: { not: BotTradeStatus.COMPLETED },
        trade: { user: { robloxUserId } },
      },
      include: this.botTradeInclude,
      orderBy: { id: "desc" },
    });
  }

  /**
   * Get roblox user IDs that have active (IN_PROGRESS) bot trades for a specific bot
   */
  async getActiveTradeUserIds(botId: string): Promise<Set<number>> {
    const botTrades = await this.prisma.botTrade.findMany({
      where: {
        botId,
        status: { not: BotTradeStatus.COMPLETED },
        trade: { status: TradeStatus.IN_PROGRESS },
      },
      select: {
        trade: { select: { user: { select: { robloxUserId: true } } } },
      },
    });
    return new Set(botTrades.map((bt) => Number(bt.trade.user.robloxUserId)));
  }

  /**
   * Whether a user currently has an IN_PROGRESS trade or a pending
   * (uncompleted) inventory request. Used to gate friend request acceptance.
   */
  async hasActiveTradeOrInventoryRequest(
    robloxUserId: string,
  ): Promise<boolean> {
    const [trade, inventoryRequest] = await Promise.all([
      this.prisma.trade.findFirst({
        where: {
          status: TradeStatus.IN_PROGRESS,
          user: { robloxUserId },
        },
        select: { id: true },
      }),
      this.prisma.inventoryRequest.findFirst({
        where: {
          completedAt: null,
          user: { robloxUserId },
        },
        select: { id: true },
      }),
    ]);
    return trade !== null || inventoryRequest !== null;
  }

  /**
   * Get trade details for a specific user
   * @param robloxUsername - The Roblox username of the user to get the trade for
   * @returns The trade with all relations if found, otherwise null
   */
  async getUserTrade(
    robloxUsername: string,
  ): Promise<TradeWithAllRelations | null> {
    try {
      const trade = await this.prisma.trade.findFirst({
        where: {
          user: {
            robloxUsername: {
              equals: robloxUsername,
            },
          },
          status: TradeStatus.IN_PROGRESS,
        },
        include: this.tradeInclude,
      });

      return trade;
    } catch (error) {
      this.logger.error(
        `Failed to get trade for user ${robloxUsername}:`,
        error,
      );
      return null;
    }
  }

  /**
   * Update the status of a parent trade
   * @param data The trade data
   */
  async updateTradeStatus(data: TradeCompleteData) {
    const { id, status, cancelReason } = data;
    const releaseLock = await this.acquireTradeLock(id);
    try {
      // Get the trade with its items
      const trade = await this.getTradeById(id);

      if (!trade) {
        throw new Error(`Trade not found: ${id}`);
      }

      // Separate items by role (flatten across bot trades)
      const flatItems = trade.botTrades.flatMap((bt) => bt.items);
      const userItems = flatItems.filter(
        (item) => item.tradeRole === TradeRole.USER,
      );
      const resolvedReason = this.resolveTradeStatusReason(
        trade.cancelReason,
        status,
        cancelReason,
      );

      await this.prisma.trade.update({
        where: { id },
        data: { status, cancelReason: resolvedReason },
      });

      // Announce the committed status now so a later affiliate-tx failure can't
      // prevent SSE clients from seeing a status that did persist.
      this.pubSub
        .publish("trade:status", { tradeId: id, userId: trade.userId })
        .catch((error) =>
          this.logger.error("Failed to publish trade:status", error),
        );

      if (trade.user.appliedAffiliateCode && status === TradeStatus.COMPLETED) {
        const user = trade.user;

        const totalProfit =
          userItems?.reduce((total, item) => {
            const buyPrice = new Decimal(item.price.buyPrice);
            const sellPrice = new Decimal(item.price.sellPrice);
            const marketPrice = new Decimal(item.price.marketPrice);
            let profit = marketPrice.minus(buyPrice).times(item.quantity);
            if (profit.isNegative()) {
              const averagePrice = buyPrice.plus(sellPrice).div(2);
              profit = averagePrice.minus(buyPrice).times(item.quantity);
            }
            return total.plus(profit);
          }, new Decimal(0)) || new Decimal(0);

        const givenItemsValue =
          userItems?.reduce((total, item) => {
            const itemValue = new Decimal(item.price.buyPrice).times(
              item.quantity,
            );
            return total.plus(itemValue);
          }, new Decimal(0)) || new Decimal(0);

        let nowMaxed = false;

        const bonusEndingBalance = await this.prisma.$transaction(
          async (tx) => {
            let bonusBalance: Decimal | null = null;

            if (!this.maxedAffiliateUserIds.has(user.id)) {
              const previousTotalTradeValue =
                (
                  await tx.affiliateTrade.aggregate({
                    _sum: { tradeGiveValue: true },
                    where: { userId: user.id },
                  })
                )._sum.tradeGiveValue || new Decimal(0);

              const newTotalTradeValue =
                previousTotalTradeValue.plus(givenItemsValue);

              for (const goal of PROGRESS_GOALS) {
                if (
                  previousTotalTradeValue.lessThan(goal.amount) &&
                  newTotalTradeValue.greaterThanOrEqualTo(goal.amount)
                ) {
                  const { siteBalance: endingSiteBalance } =
                    await tx.user.update({
                      where: { id: user.id },
                      data: { siteBalance: { increment: goal.reward } },
                    });

                  await tx.siteBalanceTransaction.create({
                    data: {
                      userId: user.id,
                      amount: goal.reward,
                      startingSiteBalance: endingSiteBalance.minus(goal.reward),
                      endingSiteBalance,
                      tradeId: trade.id,
                      reason: SiteBalanceTransactionReason.BONUS,
                    },
                  });

                  bonusBalance = endingSiteBalance;

                  this.logger.log(
                    `User ${user.id} reached milestone of ${goal.amount} and earned a bonus of ${goal.reward}`,
                  );
                }
              }

              const maxGoal = PROGRESS_GOALS[PROGRESS_GOALS.length - 1];
              if (newTotalTradeValue.greaterThanOrEqualTo(maxGoal.amount))
                nowMaxed = true;
            }

            await this.handleAffiliateCalculations(
              tx,
              trade,
              totalProfit,
              givenItemsValue,
            );

            await tx.trade.update({
              where: { id },
              data: { status, cancelReason: resolvedReason },
            });

            return bonusBalance;
          },
        );

        if (nowMaxed) this.maxedAffiliateUserIds.add(user.id);

        // Publish post-commit; the bonus stacks on top of the trade settlement.
        if (bonusEndingBalance)
          this.pubSub
            .publish("balance:update", {
              userId: user.id,
              siteBalance: bonusEndingBalance.toString(),
            })
            .catch((error) =>
              this.logger.error("Failed to publish balance:update", error),
            );
      }

      return { success: true };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      this.logger.error("Trade status update error:", error);
      sendDiscordNotification(
        [
          `**CRITICAL: updateTradeStatus Failed**`,
          `- **Trade ID:** ${id}`,
          `- **Target Status:** ${status}`,
          `- **Cancel Reason:** ${cancelReason ?? "none"}`,
          `- **Error:** ${errorMessage}`,
        ].join("\n"),
        TRADE_INTEGRITY_WEBHOOK,
      );
      return { success: false, error: errorMessage };
    } finally {
      releaseLock();
      this.tradeStatusLocks.delete(id);
    }
  }

  /**
   * Handle affiliate calculations when a trade is completed
   */
  async handleAffiliateCalculations(
    tx: Prisma.TransactionClient,
    trade: TradeWithAllRelations,
    totalProfit: Decimal,
    givenItemsValue: Decimal,
  ) {
    this.logger.log(
      `[handleAffiliateCalculations] Starting affiliate calculations for trade ${trade.id}`,
    );

    try {
      // Only calculate affiliates if user has an affiliate code and given value > 0
      if (!trade.user.appliedAffiliateCode) {
        this.logger.log(
          `[handleAffiliateCalculations] Skipping affiliate calculations for trade ${trade.id}: No affiliate code applied`,
        );
        return;
      }

      // Calculate affiliate profit as percentage of total profit from given items
      const affiliateProfit = totalProfit
        .times(AFFILIATE_COMMISSION_RATE)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

      this.logger.log(
        `[handleAffiliateCalculations] Calculated affiliate values for trade ${trade.id}: affiliateProfit=${affiliateProfit.toString()}`,
      );

      const affiliateTradeResult = await tx.affiliateTrade.create({
        data: {
          affiliateCodeId: trade.user.appliedAffiliateCode.id,
          tradeId: trade.id,
          userId: trade.userId,
          tradeGiveValue: givenItemsValue,
          affiliateProfit: affiliateProfit,
        },
      });

      this.logger.log(
        `[handleAffiliateCalculations] Successfully created affiliate trade ${affiliateTradeResult.id} for trade ${trade.id}`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `[handleAffiliateCalculations] Error handling affiliate calculations for trade ${trade.id}:`,
        error instanceof Error ? error.message : error,
      );
      // Don't throw error to prevent trade completion from failing
    }
  }
}
