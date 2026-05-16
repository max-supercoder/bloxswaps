import { TRADE_VALIDITY_TIMEOUT_MS } from "@api/src/modules/trade/trade.constants";
import {
  BotTradeStatus,
  Trade,
  TradeRole,
  TradeStatus,
  User,
} from "@bloxswaps/database";
import { CreateTradeRequestDto, TradeResponseDto } from "@bloxswaps/dto";
import {
  PrismaService,
  PubSubService,
  TradeCancellationService,
  type TradeWithBotTrades,
} from "@bloxswaps/nest";
import type { TradeStatusMessage } from "@bloxswaps/pubsub";
import {
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { subMilliseconds } from "date-fns";
import { concat, defer, filter, from, map, mergeMap, Subject } from "rxjs";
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
import { CreatedTrade } from "./trade.types";

@Injectable()
export class TradeService implements OnModuleInit, OnModuleDestroy {
  private readonly tradePipeline: TradePipeline<
    CreateTradeRequestDto,
    CreatedTrade
  >;
  private readonly tradeStatusUpdates = new Subject<TradeStatusMessage>();
  private unsubscribeTradeStatus?: () => Promise<void>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly tradeCancellation: TradeCancellationService,
    private readonly pubSub: PubSubService,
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
      (message) => this.tradeStatusUpdates.next(message),
    );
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
    const fetchTrade = () =>
      from(this.getUserTrade(tradeId, userId)).pipe(
        map((trade) =>
          plainToInstance(TradeResponseDto, trade, {
            excludeExtraneousValues: true,
          }),
        ),
      );

    // defer keeps the DB read (and auth check) tied to subscribe, not method-call time.
    const initial$ = defer(fetchTrade);

    const updates$ = this.tradeStatusUpdates.pipe(
      filter((msg) => msg.tradeId === tradeId),
      // Bus message is just a trigger; the SSE payload is a freshly fetched DTO snapshot.
      mergeMap(fetchTrade),
    );

    return concat(initial$, updates$).pipe(map((data) => ({ data })));
  }

  createTrade(
    createTradeRequest: CreateTradeRequestDto,
    session: AuthenticatedSession,
  ) {
    return this.tradePipeline.execute(createTradeRequest, { session });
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

  async getTrade(tradeId: Trade["id"]) {
    const trade = await this.prisma.trade.findFirst({
      where: { id: tradeId },
      include: {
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

    return trade;
  }

  /**
   * Get all trades for a user, including active trades.
   */
  async getUserTradesByRobloxUsername(robloxUsername: User["robloxUsername"]) {
    return await this.prisma.trade.findMany({
      where: {
        user: {
          robloxUsername: { equals: robloxUsername },
        },
      },
      include: {
        botTrades: {
          include: { items: { include: { price: true } }, bot: true },
        },
      },
    });
  }

  /**
   * Get all past trades for a user.
   */
  async getUserPastTrades(userId: User["id"]) {
    return await this.prisma.trade.findMany({
      where: {
        userId,
        status: { not: TradeStatus.IN_PROGRESS },
      },
      orderBy: { createdAt: "desc" },
      include: {
        botTrades: {
          include: { items: { include: { price: true } }, bot: true },
        },
      },
    });
  }

  /**
   * Get active trade for a given user
   */
  async getUserActiveTrade(userId: User["id"]): Promise<TradeResponseDto> {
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

    return trade;
  }
}
