import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Cron } from '@nestjs/schedule';
import {
  CLEANUP_INTERVAL_CRON_EXPRESSION,
  TRADE_VALIDITY_TIMEOUT,
} from 'src/constants/trade.constants';
import { TradeRole, TradeStatus } from '@bloxswaps/database';
import { subSeconds } from 'date-fns';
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
        status: TradeStatus.IN_PROGRESS,
        createdAt: {
          lte: subSeconds(new Date(), TRADE_VALIDITY_TIMEOUT),
        },
      },
      include: {
        items: true,
      },
    });

    // Cancel the trades
    this.tradeService.cancelTrades(expiredTrades);
  }
}
