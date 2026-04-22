import {
  CLEANUP_INTERVAL_CRON_EXPRESSION,
  TRADE_VALIDITY_TIMEOUT_MS,
} from "@api/src/modules/trade/trade.constants";
import {
  BotTradeStatus,
  TradeCancelReason,
  TradeStatus,
} from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { subMilliseconds } from "date-fns";
import { PrismaService } from "../prisma/prisma.service";
import { TradeService } from "./trade.service";
import { ExpiredTrade } from "./trade.types";

@Injectable()
export class TradeCleanupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tradeService: TradeService,
  ) {}

  /**
   * For all trades which are still ongoing but older than the given timeout,
   * set their status to timed out and free reserved items. Run periodically.
   */
  @Cron(CLEANUP_INTERVAL_CRON_EXPRESSION)
  async cleanupExpiredTrades() {
    const expiredTrades = await this.prisma.trade.findMany({
      where: {
        status: TradeStatus.IN_PROGRESS,
        createdAt: {
          lte: subMilliseconds(new Date(), TRADE_VALIDITY_TIMEOUT_MS),
        },
      },
      include: {
        botTrades: {
          include: { items: true },
        },
      },
    });

    await Promise.all(expiredTrades.map((trade) => this.expireTrade(trade)));
  }

  /**
   * Take an expired trade, update its bot trade statuses and its overall status
   * and return untraded app items to the available pool
   */
  private async expireTrade(trade: ExpiredTrade) {
    // Cancel all in-progress bot trades for this expired trade
    await this.prisma.botTrade.updateMany({
      where: { tradeId: trade.id, status: BotTradeStatus.IN_PROGRESS },
      data: { status: BotTradeStatus.CANCELLED },
    });

    // Free up untraded app items - returning them to the available pool
    await this.tradeService.freeItemAvailibility(
      this.tradeService.getUncompletedAppItems(trade),
    );

    // If any of the bot trades for this expired trade were completed
    const hasCompletedBotTrades = trade.botTrades.some(
      (botTrade) => botTrade.status === BotTradeStatus.COMPLETED,
    );

    // Update overall trade status based on whether any of the bot trades were completed
    await this.prisma.trade.updateMany({
      where: {
        id: trade.id,
        status: TradeStatus.IN_PROGRESS,
      },
      data: {
        status: hasCompletedBotTrades
          ? TradeStatus.PARTIALLY_COMPLETED
          : TradeStatus.CANCELLED,
        cancelReason: TradeCancelReason.TRADE_EXPIRED,
      },
    });
  }
}
