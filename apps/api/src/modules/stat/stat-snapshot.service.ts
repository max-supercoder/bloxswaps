import { Role } from '@bloxswaps/database';
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import Decimal from 'decimal.js';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StatSnapshotService {
  private readonly logger = new Logger(StatSnapshotService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Gets the total site balance for non-admin users
   */
  async getTotalNonAdminSiteBalance() {
    const {
      _sum: { siteBalance: totalNonAdminSiteBalance },
    } = await this.prisma.user.aggregate({
      _sum: { siteBalance: true },
      where: {
        NOT: { roles: { has: Role.ADMIN } },
      },
    });
    return totalNonAdminSiteBalance || Decimal(0);
  }

  /**
   * Gets the total value of all items currently held in our inventory by current sell price
   */
  async getTotalInventoryValue() {
    const [{ total_inventory_value: totalInventoryValue }] = await this.prisma.$queryRaw<
      Array<{ total_inventory_value: Decimal | null }>
    >`
        SELECT SUM(i.total_quantity * p.sell_price) AS total_inventory_value
        FROM "item_details" i
        JOIN (
        SELECT *,
                ROW_NUMBER() OVER (PARTITION BY item_details_id ORDER BY created_at DESC) AS rn
        FROM "price"
        ) p ON i.id = p.item_details_id
        WHERE p.rn = 1;
    `;
    return totalInventoryValue || Decimal(0);
  }

  /**
   * Update the database with a snapshot of the current state of statistics
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async takeSnapshot() {
    try {
      const [totalInventoryValue, totalNonAdminSiteBalance] = await Promise.all([
        this.getTotalInventoryValue(),
        this.getTotalNonAdminSiteBalance(),
      ]);

      await this.prisma.statSnapshot.create({
        data: {
          totalInventoryValue,
          totalNonAdminSiteBalance,
        },
      });
    } catch (error) {
      this.logger.error('Failed to take stats snapshot', error);
    }
  }
}
