import { DataCache } from "@api/src/common/utils/data-cache";
import { roundDownTo } from "@api/src/common/utils/number-utils";
import { DAY_MS, MIN_MS } from "@api/src/constants/time.constants";
import { ItemDetails, TradeStatus } from "@bloxswaps/database";
import {
  MAX_STAT_DAYS,
  PriceHistoryPointResponseDto,
  PricePredictionBadge,
  TradeVolumePointResponseDto,
  TrendingItemResponseDto,
} from "@bloxswaps/dto";
import { Injectable, NotFoundException } from "@nestjs/common";
import { startOfDay, subDays, subHours } from "date-fns";
import { ItemService } from "../item/item.service";
import { PrismaService } from "../prisma/prisma.service";
import {
  ITEM_STAT_TTL_MS,
  PRICE_CHANGE_RATIO,
  TOP_ITEMS_COUNT,
  TRENDING_ITEMS_COUNT,
  VOLUME_IMBALANCE_RATIO,
} from "./stat.constants";
import { HomePageStats } from "./stat.interface";

// Storage-shaped row that backs PriceHistoryPointResponseDto. The DTO renames
// `createdAt` -> `timestamp` via class-transformer at the wire boundary; this
// type lets the service operate in storage vocabulary (matches Prisma rows).
type PriceHistorySnapshot = Omit<PriceHistoryPointResponseDto, "timestamp"> & {
  createdAt: PriceHistoryPointResponseDto["timestamp"];
};

@Injectable()
export class StatService {
  private priceHistoryCaches = new Map<
    string,
    DataCache<PriceHistorySnapshot[]>
  >();
  private tradeVolumeCaches = new Map<
    string,
    DataCache<TradeVolumePointResponseDto[]>
  >();

  private topItemIdsCache = new DataCache<ItemDetails["id"][]>(
    async () => this.fetchTopItemIds(),
    DAY_MS,
    true,
  );

  private trendingItemsCache = new DataCache<TrendingItemResponseDto[]>(
    async () => this.fetchTrendingItems(),
    // Trending items should be updated more frequently, hence a shorter TTL:
    5 * MIN_MS,
    true,
  );

  private homePageStatsCache = new DataCache<HomePageStats>(
    async () => this.fetchHomePageStats(),
    DAY_MS,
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
        LIMIT ${TOP_ITEMS_COUNT};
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
  private async fetchTrendingItems(): Promise<TrendingItemResponseDto[]> {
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
        LIMIT ${TRENDING_ITEMS_COUNT};
    `;

    if (!volumeRows.length) return [];

    const items = await this.itemService.getItemsWithPricesByIds(
      volumeRows.map((r) => r.item_details_id),
    );
    const itemsById = new Map(items.map((item) => [item.id, item]));

    return volumeRows.flatMap(({ item_details_id, volume }) => {
      const item = itemsById.get(item_details_id);
      const currentPrice = item?.prices[0];
      if (!item || !currentPrice) return [];
      return [
        {
          id: item.id,
          displayName: item.displayName,
          image: item.image,
          currentPrice,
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
    return items;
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
      cache = new DataCache(fetcher, ITEM_STAT_TTL_MS, true);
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
  ): Promise<PriceHistorySnapshot[]> {
    const cache = this.getOrCreateCache(
      this.priceHistoryCaches,
      itemDetailsId,
      () => this.fetchPriceHistory(itemDetailsId),
    );
    const all = await cache.get();
    const since = startOfDay(subDays(new Date(), days - 1));
    const windowed = all.filter((entry) => entry.createdAt >= since);

    // Forward-fill gap at window start
    const needsFill =
      windowed.length === 0 || startOfDay(windowed[0].createdAt) > since;

    if (needsFill) {
      const lastBeforeWindow = all.at(-windowed.length - 1);
      if (lastBeforeWindow) {
        windowed.unshift({ ...lastBeforeWindow, createdAt: since });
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
  ): Promise<TradeVolumePointResponseDto[]> {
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
  ): Promise<PriceHistorySnapshot[]> {
    const since = startOfDay(subDays(new Date(), MAX_STAT_DAYS - 1));

    const item = await this.prisma.itemDetails.findUnique({
      where: { id: itemDetailsId },
      select: { id: true },
    });
    if (!item) throw new NotFoundException("Item not found");

    return this.prisma.price.findMany({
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
  }

  /**
   * Fetches daily trade volume (buys/sells) for an item over the max range.
   * Zero-filled via `generate_series` so the array has exactly MAX_STAT_DAYS entries.
   */
  private async fetchTradeVolume(
    itemDetailsId: string,
  ): Promise<TradeVolumePointResponseDto[]> {
    const since = startOfDay(subDays(new Date(), MAX_STAT_DAYS - 1));

    const item = await this.prisma.itemDetails.findUnique({
      where: { id: itemDetailsId },
      select: { id: true },
    });
    if (!item) throw new NotFoundException("Item not found");

    return this.prisma.$queryRaw<TradeVolumePointResponseDto[]>`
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

    if (totalBuys > totalSells * VOLUME_IMBALANCE_RATIO) {
      return {
        badge: PricePredictionBadge.RISING,
        reason: "Demand exceeds supply",
      };
    }

    if (totalSells > totalBuys * VOLUME_IMBALANCE_RATIO) {
      return {
        badge: PricePredictionBadge.DROPPING,
        reason: "Supply exceeds demand",
      };
    }

    if (priceHistory.length >= 2) {
      const firstPrice = Number(priceHistory[0].marketPrice);
      const lastPrice = Number(priceHistory.at(-1)?.marketPrice);

      if (lastPrice > firstPrice * PRICE_CHANGE_RATIO) {
        return {
          badge: PricePredictionBadge.RISING,
          reason: "Price trending up",
        };
      }

      if (firstPrice > lastPrice * PRICE_CHANGE_RATIO) {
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
