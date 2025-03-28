import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Cron } from '@nestjs/schedule';
import {
  CLEANUP_INTERVAL_CRON_EXPRESSION,
  TRADE_VALIDITY_TIMEOUT,
} from 'src/constants/trade.constants';
import { TradeStatus } from '@bloxswaps/database';
import { subSeconds } from 'date-fns';

@Injectable()
export class TradeCleanupService {
  constructor(private prisma: PrismaService) {}

  /**
   * For all trades which are still ongoing but older than the given timeout,
   * set their status to cancelled. Run periodically.
   */
  @Cron(CLEANUP_INTERVAL_CRON_EXPRESSION)
  async cleanupExpiredTrades() {
    await this.prisma.trade.updateMany({
      where: {
        status: TradeStatus.IN_PROGRESS,
        createdAt: {
          lte: subSeconds(new Date(), TRADE_VALIDITY_TIMEOUT),
        },
      },
      data: {
        status: TradeStatus.CANCELLED,
      },
    });
  }
}
