import { Role } from "@bloxswaps/database";
import { PrismaService, RedisService } from "@bloxswaps/nest";
import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import Decimal from "decimal.js";
import { ItemService } from "../item/item.service";

@Injectable()
export class StatSnapshotService {
  private readonly logger = new Logger(StatSnapshotService.name);

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private itemService: ItemService,
  ) {}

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
   * Gets the total value of all items currently held in our inventory by current sell price.
   * Total quantity is the raw inventory across every registered bot — not subtracting in-progress
   * reservations, because those items are still physically held.
   */
  async getTotalInventoryValue() {
    const [items, snapshot] = await Promise.all([
      this.itemService.getItemsWithPrices(),
      this.redis.fetchBotInventories(),
    ]);

    return items.reduce((total, item) => {
      const totalQuantity = Object.values(snapshot).reduce(
        (sum, bot) => sum + (bot.inventory[item.id] ?? 0),
        0,
      );
      return total.plus(item.prices[0].sellPrice.times(totalQuantity));
    }, new Decimal(0));
  }

  /**
   * Update the database with a snapshot of the current state of statistics
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async takeSnapshot() {
    try {
      const [totalInventoryValue, totalNonAdminSiteBalance] = await Promise.all(
        [this.getTotalInventoryValue(), this.getTotalNonAdminSiteBalance()],
      );

      await this.prisma.statSnapshot.create({
        data: {
          totalInventoryValue,
          totalNonAdminSiteBalance,
        },
      });
    } catch (error) {
      this.logger.error("Failed to take stats snapshot", error);
    }
  }
}
