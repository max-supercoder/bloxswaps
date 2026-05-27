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
   * Gets the current inventory value for each registered bot, valued at current sell prices.
   * Uses raw inventory (no subtraction for in-progress reservations — those items are still
   * physically held).
   */
  async getBotInventoryValues() {
    const [items, snapshot] = await Promise.all([
      this.itemService.getItemsWithPrices(),
      this.redis.fetchBotInventories(),
    ]);

    const sellPriceByItemId = new Map(
      items.map((item) => [item.id, item.prices[0].sellPrice]),
    );

    return Object.entries(snapshot).map(([botId, bot]) => ({
      botId,
      inventoryValue: Object.entries(bot.inventory).reduce(
        (sum, [itemId, quantity]) => {
          // Because items in inventory aren't guaranteed to be priced
          const sellPrice = sellPriceByItemId.get(itemId);
          return sellPrice ? sum.plus(sellPrice.times(quantity)) : sum;
        },
        new Decimal(0),
      ),
    }));
  }

  /**
   * Update the database with a snapshot of the current state of statistics
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async takeSnapshot() {
    try {
      const [botInventoryValues, totalNonAdminSiteBalance] = await Promise.all([
        this.getBotInventoryValues(),
        this.getTotalNonAdminSiteBalance(),
      ]);

      const totalInventoryValue = botInventoryValues.reduce(
        (sum, { inventoryValue }) => sum.plus(inventoryValue),
        new Decimal(0),
      );

      await this.prisma.statSnapshot.create({
        data: {
          totalInventoryValue,
          totalNonAdminSiteBalance,
          botInventorySnapshots: {
            createMany: {
              data: botInventoryValues,
            },
          },
        },
      });
    } catch (error) {
      this.logger.error("Failed to take stats snapshot", error);
    }
  }
}
