import {
  CLEANUP_INTERVAL_CRON_EXPRESSION,
  TRADE_VALIDITY_TIMEOUT,
} from '@api/src/constants/trade.constants';
import { BotTradeStatus, TradeStatus } from '@bloxswaps/database';
import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { subSeconds } from 'date-fns';
import { PrismaService } from '../prisma/prisma.service';
import { TradeService } from './trade.service';

@Injectable()
export class TradeCleanupService {
  constructor(
    private prisma: PrismaService,
    private tradeService: TradeService
  ) {}
  /**
   * For all trades which are still ongoing but older than the given timeout,
   * set their status to cancelled. Run periodically.
   */
  @Cron(CLEANUP_INTERVAL_CRON_EXPRESSION)
  async cleanupExpiredTrades() {
    // Get the expired trades to cancel
    const expiredTrades = await this.prisma.trade.findMany({
      where: {
        status: { in: [TradeStatus.IN_PROGRESS, TradeStatus.PARTIALLY_COMPLETED] },
        createdAt: {
          lte: subSeconds(new Date(), TRADE_VALIDITY_TIMEOUT),
        },
      },
      include: {
        botTrades: {
          include: { items: true },
        },
      },
    });

    for (const trade of expiredTrades) {
      // Mark any in-progress bot trades as timed out
      await this.prisma.botTrade.updateMany({
        where: { tradeId: trade.id, status: BotTradeStatus.IN_PROGRESS },
        data: { status: BotTradeStatus.TIMED_OUT },
      });

      const hasCompleted = trade.botTrades.some((bt) => bt.status === BotTradeStatus.COMPLETED);
      const hasInProgressOrTimedOut = trade.botTrades.some(
        (bt) => bt.status !== BotTradeStatus.COMPLETED
      );

      if (!hasCompleted) {
        await this.prisma.trade.update({
          where: { id: trade.id },
          data: { status: TradeStatus.TIMED_OUT },
        });
        continue;
      }

      if (hasCompleted && hasInProgressOrTimedOut) {
        await this.prisma.trade.update({
          where: { id: trade.id },
          data: { status: TradeStatus.PARTIALLY_COMPLETED },
        });
      }
    }
  }
}
