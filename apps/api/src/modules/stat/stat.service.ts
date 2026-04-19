import { DataCache } from "@api/src/common/utils/data-cache";
import { roundDownTo } from "@api/src/common/utils/number-utils";
import { ItemDetails, TradeStatus } from "@bloxswaps/database";
import { MAX_STAT_DAYS, PricePredictionBadge } from "@bloxswaps/dto";
import { Injectable, NotFoundException } from "@nestjs/common";
import { startOfDay, subDays, subHours } from "date-fns";
import { ItemService } from "../item/item.service";
import { PrismaService } from "../prisma/prisma.service";
import {
  HomePageStats,
  PriceHistoryEntry,
  TradeVolumeEntry,
  TrendingItem,
} from "./stat.interface";

@Injectable()
export class StatService {
  private TOP_ITEMS_COUNT = 30;
  private TRENDING_ITEMS_COUNT = 30;
  private MIN_MS = 60 * 1000;
  private DAY_MS = 24 * 60 * 60 * 1000;
  private VOLUME_IMBALANCE_RATIO = 1.25;
  private PRICE_CHANGE_RATIO = 1.1;
  private ITEM_STAT_TTL_MS = 15 * this.MIN_MS;
  private priceHistoryCaches = new Map<
    string,
    DataCache<PriceHistoryEntry[]>
  >();
  private tradeVolumeCaches = new Map<string, DataCache<TradeVolumeEntry[]>>();

  private topItemIdsCache = new DataCache<ItemDetails["id"][]>(
    async () => this.fetchTopItemIds(),
    this.DAY_MS,
    true,
  );

  private trendingItemsCache = new DataCache<TrendingItem[]>(
    async () => this.fetchTrendingItems(),
    // Trending items should be updated more frequently, hence a shorter TTL:
    5 * this.MIN_MS,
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
   * Aggregates the most traded items in the last 24 hours, then enriches them
   * with the metadata the trending bar needs (display name, image, latest
   * price). Two queries: a raw aggregation for ids+volumes and a typed Prisma
   * fetch for the relations.
   *
   * Volumes are zipped onto the items in-memory and re-ordered by volume desc
   * (Prisma's `IN` lookup does not preserve input order).
   */
  private async fetchTrendingItems(): Promise<TrendingItem[]> {
    const since = subHours(new Date(), 24);
    const volumeRows = await this.prisma.$queryRaw<
      { item_details_id: string; volume: number }[]
    >`
        SELECT
            ti.item_details_id,
            CAST(SUM(ti.quantity) AS INTEGER) AS volume
        FROM trade_item ti
        JOIN bot_trade bt ON bt.id = ti.bot_trade_id
        JOIN trade t ON t.id = bt.trade_id
        WHERE bt.status = 'COMPLETED'
          AND t.created_at >= ${since}
        GROUP BY ti.item_details_id
        ORDER BY SUM(ti.quantity) DESC
        LIMIT ${this.TRENDING_ITEMS_COUNT};
    `;

    if (volumeRows.length === 0) return [];

    const items = await this.itemService.getItemsWithPricesByIds(
      volumeRows.map((r) => r.item_details_id),
    );
    const itemsById = new Map(items.map((item) => [item.id, item]));

    return volumeRows.flatMap(({ item_details_id, volume }) => {
      const item = itemsById.get(item_details_id);
      if (!item) return [];
      return [
        {
          id: item.id,
          displayName: item.displayName,
          image: item.image,
          currentPrice: item.prices[0],
          volume,
        },
      ];
    });
  }

  /**
   * Get the top traded items with their prices using cache
   */
  async getTopItems() {
    const topItemIds = await this.topItemIdsCache.get();
    return this.itemService.getItemsWithPricesByIds(topItemIds);
  }

  /**
   * Get the trending items envelope (cached payload + last refresh timestamp).
   */
  async getTrendingItems() {
    const items = await this.trendingItemsCache.get();
    return {
      refreshedAt: this.trendingItemsCache.lastRefreshedAt,
      items,
    };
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
      totalUsers: roundDownTo(totalUsers, 10000),
      totalCompletedTrades: roundDownTo(totalCompletedTrades, 10000),
    };
  }

  /**
   * Get home page stats using cache
   */
  async getHomePageStats(): Promise<HomePageStats> {
    return this.homePageStatsCache.get();
  }

  private getOrCreateCache<T>(
    map: Map<string, DataCache<T>>,
    key: string,
    fetcher: () => Promise<T>,
  ): DataCache<T> {
    let cache = map.get(key);
    if (!cache) {
      cache = new DataCache(fetcher, this.ITEM_STAT_TTL_MS, true);
      map.set(key, cache);
    }
    return cache;
  }

  /**
   * Price history for the last N days, sliced from the cached full range.
   *
   * Snapshots are sparse (only recorded when price changes). If no snapshot
   * falls on the boundary day, the last known price before the window is
   * prepended — stamped at `since` — so there's always a start-of-window value.
   */
  async getPriceHistory(
    itemDetailsId: string,
    days: number = 30,
  ): Promise<PriceHistoryEntry[]> {
    const cache = this.getOrCreateCache(
      this.priceHistoryCaches,
      itemDetailsId,
      () => this.fetchPriceHistory(itemDetailsId),
    );
    const all = await cache.get();
    const since = startOfDay(subDays(new Date(), days - 1));
    const windowed = all.filter((entry) => entry.timestamp >= since);

    // Forward-fill gap at window start
    const needsFill =
      windowed.length === 0 || startOfDay(windowed[0].timestamp) > since;

    if (needsFill) {
      for (let i = all.length - 1; i >= 0; i--) {
        if (all[i].timestamp < since) {
          windowed.unshift({ ...all[i], timestamp: since });
          break;
        }
      }
    }

    return windowed;
  }

  /**
   * Get daily trade volume (buys/sells) for an item over the last N calendar
   * days, today inclusive. Days with no trades are zero-filled in SQL via
   * `generate_series` so the response always contains exactly N points.
   *
   * `since` is aligned to the start of the calendar day so the bucket count
   * matches the requested range (e.g. days=7 → 7 buckets, not 8 from a
   * partial first day).
   */
  async getTradeVolume(
    itemDetailsId: string,
    days: number = 30,
  ): Promise<TradeVolumeEntry[]> {
    const cache = this.getOrCreateCache(
      this.tradeVolumeCaches,
      itemDetailsId,
      () => this.fetchTradeVolume(itemDetailsId),
    );
    const all = await cache.get();
    return all.slice(-days);
  }

  /**
   * Fetches all price snapshots for an item over the max range.
   * Sparse list — no zero-fill, since "no snapshot on day X" ≠ "price was 0".
   */
  private async fetchPriceHistory(
    itemDetailsId: string,
  ): Promise<PriceHistoryEntry[]> {
    const since = startOfDay(subDays(new Date(), MAX_STAT_DAYS - 1));

    const item = await this.prisma.itemDetails.findUnique({
      where: { id: itemDetailsId },
      select: { id: true },
    });
    if (!item) throw new NotFoundException("Item not found");

    const rows = await this.prisma.price.findMany({
      where: {
        itemDetailsId,
        createdAt: { gte: since },
      },
      orderBy: { createdAt: "asc" },
      select: {
        createdAt: true,
        marketPrice: true,
        buyPrice: true,
        sellPrice: true,
        demand: true,
      },
    });

    // Project `createdAt` (storage name) to `timestamp` for the chart
    // consumer. Distinct from `getTradeVolume.date` because price snapshots
    // carry meaningful time-of-day (multiple snapshots can land on the same
    // calendar day, e.g. when an admin manually edits the price), whereas
    // volume is bucketed to calendar days at 00:00 UTC.
    return rows.map(({ createdAt, ...rest }) => ({
      timestamp: createdAt,
      ...rest,
    }));
  }

  /**
   * Fetches daily trade volume (buys/sells) for an item over the max range.
   * Zero-filled via `generate_series` so the array has exactly MAX_STAT_DAYS entries.
   */
  private async fetchTradeVolume(
    itemDetailsId: string,
  ): Promise<TradeVolumeEntry[]> {
    const since = startOfDay(subDays(new Date(), MAX_STAT_DAYS - 1));

    const item = await this.prisma.itemDetails.findUnique({
      where: { id: itemDetailsId },
      select: { id: true },
    });
    if (!item) throw new NotFoundException("Item not found");

    return this.prisma.$queryRaw<TradeVolumeEntry[]>`
      WITH volumes AS (
        SELECT
          DATE(t.created_at) AS date,
          SUM(CASE WHEN ti.trade_role = 'APP' THEN ti.quantity ELSE 0 END) AS buys,
          SUM(CASE WHEN ti.trade_role = 'USER' THEN ti.quantity ELSE 0 END) AS sells
        FROM trade_item ti
        JOIN bot_trade bt ON bt.id = ti.bot_trade_id
        JOIN trade t ON t.id = bt.trade_id
        WHERE bt.status = 'COMPLETED'
          AND ti.item_details_id = ${itemDetailsId}
          AND t.created_at >= ${since}
        GROUP BY DATE(t.created_at)
      )
      SELECT
        d::date AS date,
        CAST(COALESCE(v.buys, 0) AS INTEGER) AS buys,
        CAST(COALESCE(v.sells, 0) AS INTEGER) AS sells
      FROM generate_series(${since}::date, CURRENT_DATE, '1 day'::interval) AS d
      LEFT JOIN volumes v ON v.date = d::date
      ORDER BY d ASC
    `;
  }

  /**
   * Price prediction badge for an item.
   *
   * Algorithm (volume-primary, price as tiebreaker):
   *  1. Sum buys vs sells over the last 7 days.
   *     - buys > sells * 1.25  →  volume says RISING
   *     - sells > buys * 1.25  →  volume says DROPPING
   *     - otherwise            →  volume is inconclusive
   *  2. If volume is clear, use it directly.
   *  3. If volume is inconclusive, compare first vs last marketPrice
   *     over the same 7 days:
   *     - last > first * 1.10  →  RISING
   *     - first > last * 1.10  →  DROPPING
   *     - otherwise            →  STABLE
   *
   * Price acts as tiebreaker so that admin/scraper-driven price changes
   * still surface when trade volume is balanced.
   */
  async getPricePrediction(itemDetailsId: string) {
    const [volume, priceHistory] = await Promise.all([
      this.getTradeVolume(itemDetailsId, 7),
      this.getPriceHistory(itemDetailsId, 7),
    ]);

    const totalBuys = volume.reduce((sum, v) => sum + v.buys, 0);
    const totalSells = volume.reduce((sum, v) => sum + v.sells, 0);

    if (totalBuys > totalSells * this.VOLUME_IMBALANCE_RATIO) {
      return {
        badge: PricePredictionBadge.RISING,
        reason: "Demand exceeds supply",
      };
    }

    if (totalSells > totalBuys * this.VOLUME_IMBALANCE_RATIO) {
      return {
        badge: PricePredictionBadge.DROPPING,
        reason: "Supply exceeds demand",
      };
    }

    if (priceHistory.length >= 2) {
      const firstPrice = Number(priceHistory[0].marketPrice);
      const lastPrice = Number(
        priceHistory[priceHistory.length - 1].marketPrice,
      );

      if (lastPrice > firstPrice * this.PRICE_CHANGE_RATIO) {
        return {
          badge: PricePredictionBadge.RISING,
          reason: "Price trending up",
        };
      }

      if (firstPrice > lastPrice * this.PRICE_CHANGE_RATIO) {
        return {
          badge: PricePredictionBadge.DROPPING,
          reason: "Price trending down",
        };
      }
    }

    return {
      badge: PricePredictionBadge.STABLE,
      reason: "Balanced trade volume",
    };
  }
}
