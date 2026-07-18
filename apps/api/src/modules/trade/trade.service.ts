import {
  TRADE_CLEANUP_STEP_EXTENSION_MS,
  TRADE_VALIDITY_TIMEOUT_MS,
} from "@api/src/modules/trade/trade.constants";
import { depositCancelCascades, isDepositLeg } from "@bloxswaps/common";
import {
  BotTrade,
  BotTradeStatus,
  Trade,
  TradeCancelReason,
  TradeRole,
  TradeStatus,
  User,
} from "@bloxswaps/database";
import {
  CreateTradeRequestDto,
  OffsetPaginationQueryDto,
} from "@bloxswaps/dto";
import {
  PrismaService,
  PubSubService,
  RedisService,
  TradeCancellationService,
  type TradeWithBotTrades,
} from "@bloxswaps/nest";
import type { TradeStatusMessage } from "@bloxswaps/pubsub";
import { InjectQueue } from "@nestjs/bullmq";
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { Queue } from "bullmq";
import { subMilliseconds } from "date-fns";
import {
  catchError,
  concat,
  defer,
  EMPTY,
  filter,
  from,
  mergeMap,
  Subject,
} from "rxjs";
import { AuthenticatedSession } from "../auth/auth.types";
import { AllocateBotsStep } from "./steps/allocate-bots.step";
import { BalanceCheckStep } from "./steps/balance-check.step";
import { BanCheckStep } from "./steps/ban-check.step";
import { CooldownCheckStep } from "./steps/cooldown-check.step";
import { EnrichInputStep } from "./steps/enrich-input.step";
import { ItemCountsCheckStep } from "./steps/item-counts-check.step";
import { OngoingTradeCheckStep } from "./steps/ongoing-trade-check.step";
import { PersistTradeStep } from "./steps/persist-trade.step";
import { PublishQuantityStep } from "./steps/publish-quantity.step";
import { ScheduleCleanupStep } from "./steps/schedule-cleanup.step";
import { TradeActiveCheckStep } from "./steps/trade-active-check.step";
import { UserInventoryCheckStep } from "./steps/user-inventory-check.step";
import { TradePipeline } from "./trade.pipeline";
import { CreatedTrade, TradeCleanupJobData } from "./trade.types";

@Injectable()
export class TradeService implements OnModuleInit, OnModuleDestroy {
  private readonly tradePipeline: TradePipeline<
    CreateTradeRequestDto,
    CreatedTrade
  >;
  private readonly tradeStatusUpdates = new Subject<TradeStatusMessage>();
  // Per-user bus consumed by RealtimeService; filtered downstream by userId.
  readonly tradeStatusUpdates$ = this.tradeStatusUpdates.asObservable();
  private unsubscribeTradeStatus?: () => Promise<void>;
  private readonly logger = new Logger(TradeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly tradeCancellation: TradeCancellationService,
    private readonly pubSub: PubSubService,
    @InjectQueue("trade")
    private readonly tradeQueue: Queue<TradeCleanupJobData>,
    private readonly banCheckStep: BanCheckStep,
    private readonly tradeActiveCheckStep: TradeActiveCheckStep,
    private readonly itemCountsCheckStep: ItemCountsCheckStep,
    private readonly ongoingTradeCheckStep: OngoingTradeCheckStep,
    private readonly cooldownCheckStep: CooldownCheckStep,
    private readonly enrichInputStep: EnrichInputStep,
    private readonly balanceCheckStep: BalanceCheckStep,
    private readonly userInventoryCheckStep: UserInventoryCheckStep,
    private readonly allocateBotsStep: AllocateBotsStep,
    private readonly persistTradeStep: PersistTradeStep,
    private readonly scheduleCleanupStep: ScheduleCleanupStep,
    private readonly publishQuantityStep: PublishQuantityStep,
  ) {
    this.tradePipeline = TradePipeline.create<CreateTradeRequestDto>()
      .addStep(this.banCheckStep)
      .addStep(this.tradeActiveCheckStep)
      .addStep(this.itemCountsCheckStep)
      .addStep(this.ongoingTradeCheckStep)
      .addStep(this.cooldownCheckStep)
      .addStep(this.enrichInputStep)
      .addStep(this.balanceCheckStep)
      .addStep(this.userInventoryCheckStep)
      .addStep(this.allocateBotsStep)
      .addStep(this.persistTradeStep)
      .addStep(this.scheduleCleanupStep)
      .addStep(this.publishQuantityStep);
  }

  async onModuleInit() {
    this.unsubscribeTradeStatus = await this.pubSub.subscribe(
      "trade:status",
      (message) => {
        this.tradeStatusUpdates.next(message);
        // Each completion pushes the expiry out so active multi-bot trades survive.
        this.extendTradeCleanup(message.tradeId).catch((error) =>
          this.logger.error("Failed to extend trade cleanup", error),
        );
      },
    );
  }

  // Reset the trade's cleanup job to fire TRADE_CLEANUP_STEP_EXTENSION_MS from now.
  private async extendTradeCleanup(tradeId: Trade["id"]) {
    const job = await this.tradeQueue.getJob(`cleanup-${tradeId}`);
    if (!job) return;
    if ((await job.getState()) !== "delayed") return;
    await job.changeDelay(TRADE_CLEANUP_STEP_EXTENSION_MS);
  }

  async onModuleDestroy() {
    await this.unsubscribeTradeStatus?.();
    this.tradeStatusUpdates.complete();
  }

  /**
   * SSE: stream a user's trade status updates.
   * Verifies ownership lazily on subscribe (404 if not the owner), replays
   * the current trade state, then forwards each status mutation as a fresh
   * snapshot fetched from the database.
   */
  getTradeStatusUpdates(tradeId: Trade["id"], userId: User["id"]) {
    // Throws if userId doesn't own the trade - doubles as the auth gate via defer below.
    const fetchTrade = () => from(this.getUserTrade(tradeId, userId));

    // defer keeps the DB read (and auth check) tied to subscribe, not method-call time.
    const initial$ = defer(fetchTrade);

    const updates$ = this.tradeStatusUpdates.pipe(
      filter((msg) => msg.tradeId === tradeId),
      // Bus message is just a trigger; the SSE payload is a freshly fetched trade snapshot.
      // A transient re-fetch failure skips that event rather than tearing down the stream.
      mergeMap(() => fetchTrade().pipe(catchError(() => EMPTY))),
    );

    return concat(initial$, updates$);
  }

  createTrade(
    createTradeRequest: CreateTradeRequestDto,
    session: AuthenticatedSession,
  ) {
    return this.tradePipeline.execute(createTradeRequest, {
      session,
    });
  }

  // The per-leg joined flag is wire-only (Redis bot_trade:{id}:joined) — stamp it wherever a snapshot is served.
  private async withJoined<T extends { botTrades: Pick<BotTrade, "id">[] }>(
    trade: T,
  ) {
    const joined = await this.redis.joinedBotTrades(
      trade.botTrades.map((bt) => bt.id),
    );
    return {
      ...trade,
      botTrades: trade.botTrades.map((bt) => ({
        ...bt,
        joined: joined.has(bt.id),
      })),
    };
  }

  /**
   * Get all the items that must be returned to the available pool from a trade
   * Consists of all APP items from bot trades that didn't complete
   */
  getUncompletedAppItems(trade: TradeWithBotTrades) {
    return trade.botTrades
      .filter((botTrade) => botTrade.status !== BotTradeStatus.COMPLETED)
      .flatMap((botTrade) =>
        botTrade.items.filter((item) => item.tradeRole === TradeRole.APP),
      );
  }

  /**
   * Cancel all ongoing trades for a given user
   */
  async cancelOngoingTrades(userId: User["id"]) {
    const ongoingTrades = await this.prisma.trade.findMany({
      where: {
        userId: userId,
        status: TradeStatus.IN_PROGRESS,
        createdAt: {
          gt: subMilliseconds(new Date(), TRADE_VALIDITY_TIMEOUT_MS),
        },
      },
      include: {
        botTrades: {
          include: { items: { include: { itemDetails: true } } },
        },
      },
    });

    for (const ongoingTrade of ongoingTrades) {
      // Only in-progress legs matter — lingering in a completed leg's lobby shouldn't block cancellation.
      const joined = await this.redis.joinedBotTrades(
        ongoingTrade.botTrades
          .filter((bt) => bt.status === BotTradeStatus.IN_PROGRESS)
          .map((bt) => bt.id),
      );
      if (joined.size > 0)
        throw new ConflictException(
          "You can't cancel a trade while you're in a bot's game",
        );
    }

    await Promise.all(
      ongoingTrades.map((ongoingTrade) => {
        const hasCompletedBotTrades = ongoingTrade.botTrades.some(
          (bt) => bt.status === BotTradeStatus.COMPLETED,
        );

        return this.tradeCancellation.cancelTrade(ongoingTrade, {
          status: hasCompletedBotTrades
            ? TradeStatus.PARTIALLY_COMPLETED
            : TradeStatus.CANCELLED,
        });
      }),
    );
  }

  // Force-cancel every in-progress trade when a user is banned. No in-game guard — a banned
  // user's trades must not survive, whether or not they're sitting in a bot's lobby.
  async cancelTradesForBannedUser(userId: User["id"]) {
    const ongoingTrades = await this.prisma.trade.findMany({
      where: { userId, status: TradeStatus.IN_PROGRESS },
      include: {
        botTrades: {
          include: { items: { include: { itemDetails: true } } },
        },
      },
    });

    await Promise.all(
      ongoingTrades.map((ongoingTrade) => {
        const hasCompletedBotTrades = ongoingTrade.botTrades.some(
          (bt) => bt.status === BotTradeStatus.COMPLETED,
        );

        return this.tradeCancellation.cancelTrade(ongoingTrade, {
          status: hasCompletedBotTrades
            ? TradeStatus.PARTIALLY_COMPLETED
            : TradeStatus.CANCELLED,
          reason: TradeCancelReason.USER_BANNED,
        });
      }),
    );
  }

  /**
   * Cancel a single leg of the user's in-progress trade.
   */
  // Returns true when this cancel ended the whole trade, false when the trade keeps running
  // (a withdraw leg cancelled while siblings remain in progress).
  async cancelBotTrade(
    userId: User["id"],
    botTradeId: BotTrade["id"],
  ): Promise<boolean> {
    // Ownership + parent-IN_PROGRESS in one query; siteBalance decides whether a deposit cancel cascades.
    const trade = await this.prisma.trade.findFirst({
      where: {
        userId,
        status: TradeStatus.IN_PROGRESS,
        botTrades: { some: { id: botTradeId } },
      },
      include: {
        user: { select: { siteBalance: true } },
        botTrades: {
          include: { items: { include: { itemDetails: true } } },
        },
      },
    });
    if (!trade) throw new NotFoundException("Invalid trade leg");

    const leg = trade.botTrades.find((bt) => bt.id === botTradeId);
    // Cancelling the deposit tears down the whole trade only when the user can't fund the remaining
    // withdrawals without its credit; otherwise it drops just the deposit and the funded withdraws continue.
    const cascades =
      !!leg &&
      isDepositLeg(leg) &&
      depositCancelCascades(trade.user.siteBalance, trade.appItemsValue);

    // A cascading deposit cancel touches every in-progress leg, so any of their lobbies blocks it;
    // a single-leg cancel only touches its own.
    const affectedLegIds = cascades
      ? trade.botTrades
          .filter((bt) => bt.status === BotTradeStatus.IN_PROGRESS)
          .map((bt) => bt.id)
      : [botTradeId];
    if ((await this.redis.joinedBotTrades(affectedLegIds)).size > 0)
      throw new ConflictException(
        "You can't cancel this trade while you're in the bot's game",
      );

    if (cascades) {
      const cancelled = await this.tradeCancellation.cancelTradeFromLeg(
        trade,
        botTradeId,
        TradeCancelReason.USER_CANCELLED,
      );
      if (!cancelled)
        throw new ConflictException("Trade leg already completed");
      return true;
    }

    return this.tradeCancellation.cancelLeg(
      trade,
      botTradeId,
      TradeCancelReason.USER_CANCELLED,
    );
  }

  async getTrade(tradeId: Trade["id"]) {
    const trade = await this.prisma.trade.findFirst({
      where: { id: tradeId },
      include: {
        user: true,
        botTrades: {
          include: { items: { include: { price: true } }, bot: true },
        },
      },
    });

    if (!trade) throw new NotFoundException("Trade not found");

    return trade;
  }

  /**
   * Get a user's trade. A user can only access their own trades.
   */
  async getUserTrade(tradeId: Trade["id"], userId: User["id"]) {
    const trade = await this.prisma.trade.findFirst({
      where: {
        id: tradeId,
        userId,
      },
      include: {
        botTrades: {
          include: { items: { include: { price: true } }, bot: true },
        },
      },
    });

    if (!trade) throw new NotFoundException("Invalid trade");

    return this.withJoined(trade);
  }

  /**
   * Get a page of trades for a user (admin), including active trades.
   */
  async getUserTradesByRobloxUsername(
    robloxUsername: User["robloxUsername"],
    { page, pageSize }: OffsetPaginationQueryDto,
  ) {
    const where = { user: { robloxUsername: { equals: robloxUsername } } };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.trade.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: true,
          botTrades: {
            include: { items: { include: { price: true } }, bot: true },
          },
        },
      }),
      this.prisma.trade.count({ where }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  /**
   * Get a page of past trades for a user.
   */
  async getUserPastTrades(
    userId: User["id"],
    { page, pageSize }: OffsetPaginationQueryDto,
  ) {
    const where = { userId, status: { not: TradeStatus.IN_PROGRESS } };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.trade.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          botTrades: {
            include: { items: { include: { price: true } }, bot: true },
          },
        },
      }),
      this.prisma.trade.count({ where }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  /**
   * Get active trade for a given user
   */
  async getUserActiveTrade(userId: User["id"]) {
    const trade = await this.prisma.trade.findFirst({
      where: {
        userId,
        status: TradeStatus.IN_PROGRESS,
        createdAt: {
          gt: subMilliseconds(new Date(), TRADE_VALIDITY_TIMEOUT_MS),
        },
      },
      include: {
        botTrades: {
          include: {
            items: { include: { price: true } },
            bot: true,
          },
        },
      },
    });

    if (!trade) throw new NotFoundException("Invalid trade");

    return this.withJoined(trade);
  }
}
