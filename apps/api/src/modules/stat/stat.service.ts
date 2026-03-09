import { DataCache } from "@api/src/common/utils/data-cache";
import { NumberUtils } from "@api/src/common/utils/number-utils";
import { ItemDetails, TradeStatus } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { ItemService } from "../item/item.service";
import { PrismaService } from "../prisma/prisma.service";
import { HomePageStats } from "./stat.interface";

@Injectable()
export class StatService {
  private TOP_ITEMS_COUNT = 30;
  private DAY_MS = 24 * 60 * 60 * 1000;
  private topItemIdsCache = new DataCache<ItemDetails["id"][]>(
    async () => this.fetchTopItemIds(),
    this.DAY_MS,
    true,
  );

  private homePageStatsCache = new DataCache<HomePageStats>(
    async () => this.fetchHomePageStats(),
    this.DAY_MS,
    true,
  );

  constructor(
    private prisma: PrismaService,
    private itemService: ItemService,
  ) {}

  /**
   * Get the top traded item ids
   */
  private async fetchTopItemIds() {
    const rows = await this.prisma.$queryRaw<{ item_details_id: string }[]>`
        SELECT 
            ti.item_details_id
        FROM trade_item ti
        JOIN bot_trade bt ON bt.id = ti.bot_trade_id
        WHERE bt.status = 'COMPLETED'
        GROUP BY ti.item_details_id
        ORDER BY SUM(ti.quantity) DESC
        LIMIT ${this.TOP_ITEMS_COUNT};
    `;

    return rows.map((r) => r.item_details_id);
  }

  /**
   * Get the top traded items with their prices using cache
   */
  async getTopItems() {
    const topItemIds = await this.topItemIdsCache.get();
    return this.itemService.getItemsWithPricesByIds(topItemIds);
  }

  /**
   * Returns the number of registered users
   */
  private async getTotalUsers() {
    const { _count: totalUsers } = await this.prisma.user.aggregate({
      _count: true,
    });

    return totalUsers;
  }

  /**
   * Returns the number of trades that were fully or partially completed
   */
  private async getTotalCompletedTrades() {
    const { _count: totalCompletedTrades } = await this.prisma.trade.aggregate({
      _count: true,
      where: {
        status: {
          in: [TradeStatus.COMPLETED, TradeStatus.PARTIALLY_COMPLETED],
        },
      },
    });

    return totalCompletedTrades;
  }

  /**
   * Fetches home page stats
   */
  private async fetchHomePageStats(): Promise<HomePageStats> {
    const [totalUsers, totalCompletedTrades] = await Promise.all([
      this.getTotalUsers(),
      this.getTotalCompletedTrades(),
    ]);

    return {
      totalUsers: NumberUtils.roundDownTo(totalUsers, 10000),
      totalCompletedTrades: NumberUtils.roundDownTo(
        totalCompletedTrades,
        10000,
      ),
    };
  }

  /**
   * Get home page stats using cache
   */
  async getHomePageStats(): Promise<HomePageStats> {
    return this.homePageStatsCache.get();
  }
}
