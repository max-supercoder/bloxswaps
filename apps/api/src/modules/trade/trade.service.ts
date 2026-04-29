import { TRADE_VALIDITY_TIMEOUT_MS } from "@api/src/modules/trade/trade.constants";
import {
  BotTradeStatus,
  Prisma,
  Trade,
  TradeCancelReason,
  TradeRole,
  TradeStatus,
  User,
} from "@bloxswaps/database";
import { CreateTradeRequestDto, TradeResponseDto } from "@bloxswaps/dto";
import { Injectable, NotFoundException } from "@nestjs/common";
import { subMilliseconds } from "date-fns";
import { AuthenticatedSession } from "../auth/auth.types";
import { PrismaService } from "../prisma/prisma.service";
import { AllocateBotsStep } from "./steps/allocate-bots.step";
import { BalanceCheckStep } from "./steps/balance-check.step";
import { BanCheckStep } from "./steps/ban-check.step";
import { CooldownCheckStep } from "./steps/cooldown-check.step";
import { EnrichInputStep } from "./steps/enrich-input.step";
import { ItemCountsCheckStep } from "./steps/item-counts-check.step";
import { OngoingTradeCheckStep } from "./steps/ongoing-trade-check.step";
import { PersistTradeStep } from "./steps/persist-trade.step";
import { TradeActiveCheckStep } from "./steps/trade-active-check.step";
import { UserInventoryCheckStep } from "./steps/user-inventory-check.step";
import { TradePipeline } from "./trade.pipeline";
import { CreatedTrade, ExpiredTrade } from "./trade.types";

@Injectable()
export class TradeService {
  private readonly tradePipeline: TradePipeline<
    CreateTradeRequestDto,
    CreatedTrade
  >;

  constructor(
    private readonly prisma: PrismaService,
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
      .addStep(this.persistTradeStep);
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
  getUncompletedAppItems(trade: ExpiredTrade) {
    return trade.botTrades
      .filter((botTrade) => botTrade.status !== BotTradeStatus.COMPLETED)
      .flatMap((botTrade) =>
        botTrade.items.filter((item) => item.tradeRole === TradeRole.APP),
      );
  }

  async cancelTrades(
    trades: Prisma.TradeGetPayload<{
      include: { botTrades: { include: { items: true } } };
    }>[],
    status: TradeStatus = TradeStatus.CANCELLED,
  ) {
    // Cancel trades
    await this.prisma.botTrade.updateMany({
      where: {
        id: {
          in: trades.flatMap((trade) => trade.botTrades.map((bt) => bt.id)),
        },
        status: BotTradeStatus.IN_PROGRESS,
      },
      data: { status: BotTradeStatus.CANCELLED },
    });

    await this.prisma.trade.updateManyAndReturn({
      where: {
        status: TradeStatus.IN_PROGRESS,
        id: {
          in: trades.map((trade) => trade.id),
        },
      },
      data: {
        status,
        updatedAt: new Date(),
        cancelReason: TradeCancelReason.USER_CANCELLED,
      },
    });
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
          include: { items: true },
        },
      },
    });

    const hasCompletedBotTrades = ongoingTrades.some((trade) =>
      trade.botTrades.some((bt) => bt.status === BotTradeStatus.COMPLETED),
    );

    await this.cancelTrades(
      ongoingTrades,
      hasCompletedBotTrades
        ? TradeStatus.PARTIALLY_COMPLETED
        : TradeStatus.CANCELLED,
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
