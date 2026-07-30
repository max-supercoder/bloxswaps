import {
  depositCancelCascades,
  isDepositLeg,
  PROGRESS_GOALS,
  TRADE_CLEANUP_QUEUE_NAME,
  TRADE_VALIDITY_TIMEOUT_MS,
  TradeCleanupJobData,
  tradeCleanupJobId,
} from "@bloxswaps/common";
import {
  type Bot,
  type BotTrade,
  BotTradeStatus,
  Prisma,
  SiteBalanceTransactionReason,
  type Trade,
  TradeCancelReason,
  TradeRole,
  TradeStatus,
  type User,
} from "@bloxswaps/database";
import {
  PrismaService,
  PubSubService,
  RedisService,
  TradeCancellationService,
} from "@bloxswaps/nest";
import { InjectQueue } from "@nestjs/bullmq";
import { ConflictException, Injectable, Logger } from "@nestjs/common";
import { Queue } from "bullmq";
import { Decimal } from "decimal.js";
import { sendDiscordNotification } from "../../common/utils/discord-notification";
import {
  AFFILIATE_COMMISSION_RATE,
  PLAYER_LEFT_CANCEL_GRACE_MS,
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
export class TradeService {
  private readonly logger = new Logger(TradeService.name);

  private readonly tradeStatusLocks = new Map<Trade["id"], Promise<void>>();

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
    @InjectQueue(TRADE_CLEANUP_QUEUE_NAME)
    private readonly tradeCleanupQueue: Queue<
      TradeCleanupJobData,
      void,
      "cleanup"
    >,
  ) {}

  async markBotTradeJoined(
    trade: Pick<Trade, "id" | "userId">,
    botTradeId: BotTrade["id"],
  ) {
    await this.redis.markBotTradeJoined(botTradeId, TRADE_JOINED_TTL_MS);
    this.publishTradeStatus(trade);
  }

  async clearBotTradeJoined(
    trade: Pick<Trade, "id" | "userId">,
    botTradeId: BotTrade["id"],
  ) {
    await this.redis.clearBotTradeJoined(botTradeId);
    this.publishTradeStatus(trade);
  }

  // Push a fresh snapshot so the web sees per-leg joined flags flip.
  private publishTradeStatus(trade: Pick<Trade, "id" | "userId">) {
    this.pubSub
      .publish("trade:status", { tradeId: trade.id, userId: trade.userId })
      .catch((error) =>
        this.logger.error("Failed to publish trade:status", error),
      );
  }

  // A completed leg proves the trade is live, so extend its cleanup to the end of the validity window.
  // changeDelay is absolute from now, so this can only push the reap later, never past validity.
  private async bumpTradeCleanup(trade: Pick<Trade, "id" | "createdAt">) {
    const job = await this.tradeCleanupQueue.getJob(
      tradeCleanupJobId(trade.id),
    );
    if (!job) return;
    if ((await job.getState()) !== "delayed") return;
    const remainingValidity =
      trade.createdAt.getTime() + TRADE_VALIDITY_TIMEOUT_MS - Date.now();
    if (remainingValidity <= 0) return;
    await job.changeDelay(remainingValidity);
  }

  private async acquireTradeLock(tradeId: Trade["id"]): Promise<() => void> {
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
  async completeBotTrade(botTradeId: BotTrade["id"], botId: Bot["id"]) {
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
    const settlement = await this.withIdempotentTxnRetry(() =>
      this.prisma.$transaction(
        async (tx) => {
          // The pre-transaction read cannot decide `deallocate`: a cancel committing between it and
          // this update releases the reservation itself, and a stale `true` would release it twice.
          // Under READ COMMITTED the IN_PROGRESS update blocks on that cancel's row lock and then
          // re-evaluates its WHERE, so exactly one of these two branches can ever match.
          const fromInProgress = await tx.botTrade.updateMany({
            where: { id: botTrade.id, status: BotTradeStatus.IN_PROGRESS },
            data: { status: BotTradeStatus.COMPLETED },
          });
          const fromCancelled =
            fromInProgress.count === 0
              ? await tx.botTrade.updateMany({
                  where: { id: botTrade.id, status: BotTradeStatus.CANCELLED },
                  data: {
                    status: BotTradeStatus.COMPLETED,
                    cancelReason: null,
                  },
                })
              : { count: 0 };
          if (fromInProgress.count === 0 && fromCancelled.count === 0)
            return null;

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

          return { endingSiteBalance, deallocate: fromInProgress.count > 0 };
        },
        {
          maxWait: TRADE_COMPLETION_TX_MAX_WAIT_MS,
          timeout: TRADE_COMPLETION_TX_TIMEOUT_MS,
        },
      ),
    );

    // Skip side-effects on duplicate events — settleTradeItemQuantitiesOnComplete is not idempotent.
    if (!settlement) return { success: true };
    const { endingSiteBalance, deallocate } = settlement;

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

    // Retried so a transient Prisma failure (advisory-lock contention) can't leave the leg settled
    // but the parent stranded IN_PROGRESS. The claim is idempotent — a re-run either claims or no-ops.
    const claim = await this.withIdempotentTxnRetry(() =>
      this.claimParentFinalize(parent.id),
    );

    if (claim?.status === TradeStatus.COMPLETED) {
      // updateTradeStatus publishes trade:status and applies the affiliate settlement.
      await this.updateTradeStatus({
        id: parent.id,
        status: TradeStatus.COMPLETED,
      });
    } else {
      // A leg finished but the trade isn't done — push its cleanup out so the remaining legs have time.
      await this.bumpTradeCleanup(parent).catch((error) =>
        this.logger.error("Failed to bump trade cleanup", error),
      );
      // Announce per-leg progress so multi-leg clients refresh and advance to the next bot.
      this.pubSub
        .publish("trade:status", {
          tradeId: parent.id,
          userId: parent.userId,
        })
        .catch((error) =>
          this.logger.error("Failed to publish trade:status", error),
        );
    }

    // Only the caller that moved the parent out of IN_PROGRESS still owns the user's trade lock. A
    // parent an earlier cancel finalized already released it, and releaseUserTradeLock is an
    // unconditional del — releasing again would wipe the lock of a NEW trade the user has started.
    if (claim?.ownsUserLock)
      await this.redis.releaseUserTradeLock(parent.userId);

    // No item:quantity publish here (unlike cancel): settlement is net-zero on availableQuantity, nothing new to announce.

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
      deallocate,
    });

    return { success: true };
  }

  /**
   * Claim the right to drive the parent terminal, serialized on the parent id.
   *
   * completeBotTrade and TradeCancellationService.cancelTradeFromLeg both decide "am I the last
   * leg?". Without the advisory lock they each see the other's leg as still IN_PROGRESS, both skip,
   * and the parent is stranded IN_PROGRESS with terminal legs. The status-guarded updateMany makes
   * the claim atomic, so exactly one caller runs the settlement side effects.
   *
   * Returns the terminal status this call claimed, or null if legs remain or another call claimed it.
   * ownsUserLock is true only when this call moved the parent OUT of IN_PROGRESS — a parent an earlier
   * cancel already finalized had its user trade lock released there.
   */
  private async claimParentFinalize(
    tradeId: Trade["id"],
  ): Promise<{ status: TradeStatus; ownsUserLock: boolean } | null> {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${tradeId}))`;

        const inProgressLegs = await tx.botTrade.count({
          where: { tradeId, status: BotTradeStatus.IN_PROGRESS },
        });
        if (inProgressLegs > 0) return null;

        const cancelledLegs = await tx.botTrade.count({
          where: { tradeId, status: BotTradeStatus.CANCELLED },
        });
        const status =
          cancelledLegs > 0
            ? TradeStatus.PARTIALLY_COMPLETED
            : TradeStatus.COMPLETED;

        const claimed = await tx.trade.updateMany({
          where: { id: tradeId, status: TradeStatus.IN_PROGRESS },
          data: { status },
        });
        if (claimed.count > 0) return { status, ownsUserLock: true };

        // Late completion promoting a parent an earlier cancel already finalized (and unlocked):
        // CANCELLED climbs to PARTIALLY_COMPLETED/COMPLETED, PARTIALLY_COMPLETED to COMPLETED.
        // A fully completed parent has nothing cancelled left, so its cancelReason is cleared.
        const promoted = await tx.trade.updateMany({
          where: {
            id: tradeId,
            status: {
              in: [TradeStatus.CANCELLED, TradeStatus.PARTIALLY_COMPLETED],
              not: status,
            },
          },
          data: {
            status,
            ...(status === TradeStatus.COMPLETED && { cancelReason: null }),
          },
        });
        return promoted.count > 0 ? { status, ownsUserLock: false } : null;
      },
      {
        // The advisory lock blocks; Prisma's default 5s window is too tight under DB contention.
        maxWait: TRADE_COMPLETION_TX_MAX_WAIT_MS,
        timeout: TRADE_COMPLETION_TX_TIMEOUT_MS,
      },
    );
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
  async cancelEntireTrade(
    tradeId: Trade["id"],
    cancelReason?: TradeCancelReason,
  ) {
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

  // Player left the deposit lobby: defer the whole-trade cancel so a completion already in flight lands first.
  scheduleTradeCancellation(
    botTradeId: BotTrade["id"],
    cancelReason: TradeCancelReason,
  ): void {
    setTimeout(() => {
      this.cancelTradeFromLeg(botTradeId, cancelReason).catch((error) =>
        this.logger.error(
          `Failed deferred cancel for bot trade ${botTradeId}:`,
          error,
        ),
      );
    }, PLAYER_LEFT_CANCEL_GRACE_MS);
  }

  // Player left a withdraw lobby: defer cancelling only that leg (withdraws are independent),
  // so a completion already in flight for it still lands first.
  scheduleLegCancellation(
    botTradeId: BotTrade["id"],
    cancelReason: TradeCancelReason,
  ): void {
    setTimeout(() => {
      this.cancelLeg(botTradeId, cancelReason).catch((error) =>
        this.logger.error(
          `Failed deferred leg cancel for bot trade ${botTradeId}:`,
          error,
        ),
      );
    }, PLAYER_LEFT_CANCEL_GRACE_MS);
  }

  // Cancel the WHOLE trade via a triggering leg (that leg + every other in-progress leg); no-ops if it already settled.
  async cancelTradeFromLeg(
    botTradeId: BotTrade["id"],
    cancelReason: TradeCancelReason,
  ): Promise<boolean> {
    const botTrade = await this.prisma.botTrade.findUnique({
      where: { id: botTradeId },
      include: {
        trade: {
          include: {
            botTrades: {
              include: { items: { include: { itemDetails: true } } },
            },
          },
        },
      },
    });
    if (!botTrade) return false;

    return this.tradeCancellationService.cancelTradeFromLeg(
      botTrade.trade,
      botTradeId,
      cancelReason,
    );
  }

  // Cancel a single leg; the parent finalizes only when no in-progress legs remain. A ConflictException
  // means a completion won the grace race for this leg, so it is a silent no-op, not a failure.
  async cancelLeg(
    botTradeId: BotTrade["id"],
    cancelReason: TradeCancelReason,
  ): Promise<void> {
    const botTrade = await this.prisma.botTrade.findUnique({
      where: { id: botTradeId },
      include: {
        trade: {
          include: {
            botTrades: {
              include: { items: { include: { itemDetails: true } } },
            },
          },
        },
      },
    });
    if (!botTrade) return;

    try {
      await this.tradeCancellationService.cancelLeg(
        botTrade.trade,
        botTradeId,
        cancelReason,
      );
    } catch (error) {
      if (error instanceof ConflictException) return;
      throw error;
    }
  }

  // Timeout cancel for a leg: cascade to the whole trade only when it's the deposit whose credit funds
  // the withdrawals; otherwise just this leg. Returns whether anything was cancelled.
  async cancelTimedOutLeg(
    botTradeId: BotTrade["id"],
    cancelReason: TradeCancelReason,
  ): Promise<boolean> {
    const botTrade = await this.prisma.botTrade.findUnique({
      where: { id: botTradeId },
      include: {
        items: { include: { itemDetails: true } },
        trade: {
          include: {
            user: true,
            botTrades: {
              include: { items: { include: { itemDetails: true } } },
            },
          },
        },
      },
    });
    if (!botTrade) return false;

    if (
      isDepositLeg(botTrade) &&
      depositCancelCascades(
        botTrade.trade.user.siteBalance,
        botTrade.trade.appItemsValue,
      )
    )
      return this.tradeCancellationService.cancelTradeFromLeg(
        botTrade.trade,
        botTradeId,
        cancelReason,
      );

    try {
      await this.tradeCancellationService.cancelLeg(
        botTrade.trade,
        botTradeId,
        cancelReason,
      );
      return true;
    } catch (error) {
      if (error instanceof ConflictException) return false;
      throw error;
    }
  }

  /**
   * Get a parent trade by id
   * @param tradeId Trade ID
   * @param inProgressOnly Only return if status is IN_PROGRESS
   */
  async getTradeById(
    tradeId: Trade["id"],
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
    botTradeId: BotTrade["id"],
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
    botId: Bot["id"],
    robloxUserId: User["robloxUserId"],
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
  // Set<number>, not Set<User["robloxUserId"]>: it is tested against the numeric ids the Roblox API returns.
  async getActiveTradeUserIds(botId: Bot["id"]): Promise<Set<number>> {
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
    robloxUserId: User["robloxUserId"],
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
   * @param userId - The database id of the user to get the trade for
   * @returns The user's IN_PROGRESS trade with all relations, or null if they have none
   */
  // Seeks @@index([userId, status, createdAt]) directly. Use this when the caller already holds the
  // user; use getUserTradeByRobloxUserId when it only has the roblox id.
  // No createdAt bound — a settling trade legitimately outlives TRADE_VALIDITY_TIMEOUT_MS, which is
  // an API admission check, not the lifecycle ceiling (see api trade.constants TRADE_CLEANUP_MAX_LIFESPAN_MS).
  // Let a query failure throw: swallowing it into null makes a broken database look exactly like a
  // user with no trade, and every caller reads null as "they have none".
  async getUserTrade(
    userId: User["id"],
  ): Promise<TradeWithAllRelations | null> {
    return this.prisma.trade.findFirst({
      where: { userId, status: TradeStatus.IN_PROGRESS },
      // A user can hold more than one IN_PROGRESS trade; without this the unordered findFirst can
      // pin the oldest one forever. Free on the composite index.
      orderBy: { createdAt: "desc" },
      include: this.tradeInclude,
    });
  }

  /**
   * Get trade details for a specific user by their Roblox id
   * @param robloxUserId - The Roblox id of the user to get the trade for
   * @returns The user's IN_PROGRESS trade with all relations, or null if they have none
   */
  // Resolved by roblox id rather than username because usernames are mutable
  // (syncUserIdentityIfStale rewrites them), so a renamed user's trade used to become invisible
  // mid-session. One query: unique seek on roblox_user_id, then the trade composite index.
  async getUserTradeByRobloxUserId(
    robloxUserId: User["robloxUserId"],
  ): Promise<TradeWithAllRelations | null> {
    return this.prisma.trade.findFirst({
      where: { user: { robloxUserId }, status: TradeStatus.IN_PROGRESS },
      orderBy: { createdAt: "desc" },
      include: this.tradeInclude,
    });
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

      if (!trade) throw new Error(`Trade not found: ${id}`);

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
        const bonusEndingBalance = await this.applyAffiliateSettlement(trade);

        // Publish post-commit; the bonus stacks on top of the trade settlement.
        if (bonusEndingBalance)
          this.pubSub
            .publish("balance:update", {
              userId: trade.userId,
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
   * Settle affiliate rewards for a completed trade: bump the user's running
   * trade total, pay out any newly-crossed milestone bonuses, and record the
   * affiliate trade — all atomically. Returns the ending site balance when a
   * bonus was awarded (to publish post-commit), otherwise null.
   */
  private async applyAffiliateSettlement(
    trade: TradeWithAllRelations,
  ): Promise<Decimal | null> {
    const userItems = trade.botTrades
      .flatMap((bt) => bt.items)
      .filter((item) => item.tradeRole === TradeRole.USER);

    const totalProfit = userItems.reduce((total, item) => {
      const buyPrice = new Decimal(item.price.buyPrice);
      const sellPrice = new Decimal(item.price.sellPrice);
      const marketPrice = new Decimal(item.price.marketPrice);
      let profit = marketPrice.minus(buyPrice).times(item.quantity);
      if (profit.isNegative()) {
        const averagePrice = buyPrice.plus(sellPrice).div(2);
        profit = averagePrice.minus(buyPrice).times(item.quantity);
      }
      return total.plus(profit);
    }, new Decimal(0));

    const givenItemsValue = userItems.reduce(
      (total, item) =>
        total.plus(new Decimal(item.price.buyPrice).times(item.quantity)),
      new Decimal(0),
    );

    try {
      return await this.prisma.$transaction(async (tx) => {
        let bonusBalance: Decimal | null = null;

        // Atomic increment returns the new running total; the row lock serializes
        // concurrent same-user completions so milestone crossings are detected
        // exactly once without re-aggregating trade history.
        const { affiliateTradeTotal: newTotalTradeValue } =
          await tx.user.update({
            where: { id: trade.userId },
            data: { affiliateTradeTotal: { increment: givenItemsValue } },
            select: { affiliateTradeTotal: true },
          });
        const previousTotalTradeValue =
          newTotalTradeValue.minus(givenItemsValue);

        const topGoal = PROGRESS_GOALS[PROGRESS_GOALS.length - 1];
        // Once past the top milestone there's nothing left to cross — skip the scan.
        if (previousTotalTradeValue.lessThan(topGoal.amount)) {
          for (const goal of PROGRESS_GOALS) {
            if (
              previousTotalTradeValue.lessThan(goal.amount) &&
              newTotalTradeValue.greaterThanOrEqualTo(goal.amount)
            ) {
              const { siteBalance: endingSiteBalance } = await tx.user.update({
                where: { id: trade.userId },
                data: { siteBalance: { increment: goal.reward } },
              });

              await tx.siteBalanceTransaction.create({
                data: {
                  userId: trade.userId,
                  amount: goal.reward,
                  startingSiteBalance: endingSiteBalance.minus(goal.reward),
                  endingSiteBalance,
                  tradeId: trade.id,
                  reason: SiteBalanceTransactionReason.BONUS,
                },
              });

              bonusBalance = endingSiteBalance;

              this.logger.log(
                `User ${trade.userId} reached milestone of ${goal.amount} and earned a bonus of ${goal.reward}`,
              );
            }
          }
        }

        await this.handleAffiliateCalculations(
          tx,
          trade,
          totalProfit,
          givenItemsValue,
        );

        return bonusBalance;
      });
    } catch (error) {
      // Duplicate completion of an already-settled trade: the affiliate_trade
      // row's unique tradeId (the only unique write in this tx) aborts the whole
      // settlement. Idempotent no-op — don't re-increment or re-award.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        this.logger.warn(
          `Affiliate settlement skipped for trade ${trade.id}: already settled`,
        );
        return null;
      }
      throw error;
    }
  }

  /**
   * Record the affiliate trade for a completed trade. Its unique tradeId is the
   * settlement's idempotency point — a duplicate completion throws P2002 here,
   * aborting the whole transaction rather than double-crediting.
   */
  async handleAffiliateCalculations(
    tx: Prisma.TransactionClient,
    trade: TradeWithAllRelations,
    totalProfit: Decimal,
    givenItemsValue: Decimal,
  ) {
    if (!trade.user.appliedAffiliateCode) return;

    const affiliateProfit = totalProfit
      .times(AFFILIATE_COMMISSION_RATE)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    await tx.affiliateTrade.create({
      data: {
        affiliateCodeId: trade.user.appliedAffiliateCode.id,
        tradeId: trade.id,
        userId: trade.userId,
        tradeGiveValue: givenItemsValue,
        affiliateProfit,
      },
    });
  }
}
