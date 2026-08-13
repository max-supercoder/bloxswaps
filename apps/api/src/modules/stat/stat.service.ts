import { DataCache } from "@api/src/common/utils/data-cache";
import { KeyedDataCache } from "@api/src/common/utils/keyed-data-cache";
import { roundDownTo } from "@api/src/common/utils/number-utils";
import { ItemDetails, Prisma, TradeStatus } from "@bloxswaps/database";
import {
  MAX_STAT_DAYS,
  PricePredictionBadge,
  StockHistoryPointResponseDto,
  StockHistoryResponseDto,
  StockHistorySummaryResponseDto,
  TradeVolumePointResponseDto,
} from "@bloxswaps/dto";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable, NotFoundException } from "@nestjs/common";
import { startOfDay, subDays, subHours } from "date-fns";
import { ItemService } from "../item/item.service";
import {
  HOME_PAGE_STATS_CACHE_TTL_MS,
  PRICE_CHANGE_RATIO,
  PRICE_HISTORY_CACHE_TTL_MS,
  STOCK_HISTORY_BUCKET_MINUTES,
  STOCK_HISTORY_MAX_POINTS,
  TOP_ITEM_IDS_CACHE_TTL_MS,
  TOP_ITEMS_COUNT,
  TRADE_VOLUME_CACHE_TTL_MS,
  TRENDING_ITEMS_CACHE_TTL_MS,
  TRENDING_ITEMS_COUNT,
  VOLUME_IMBALANCE_RATIO,
} from "./stat.constants";
import { HomePageStats } from "./stat.interface";

@Injectable()
export class StatService {
  private priceHistoryCaches = new KeyedDataCache(
    (itemDetailsId) => this.fetchPriceHistory(itemDetailsId),
    PRICE_HISTORY_CACHE_TTL_MS,
    true,
  );

  private tradeVolumeCaches = new KeyedDataCache<TradeVolumePointResponseDto[]>(
    (itemDetailsId) => this.fetchTradeVolume(itemDetailsId),
    TRADE_VOLUME_CACHE_TTL_MS,
    true,
  );

  private topItemIdsCache = new DataCache<ItemDetails["id"][]>(
    async () => this.fetchTopItemIds(),
    TOP_ITEM_IDS_CACHE_TTL_MS,
    true,
  );

  private trendingItemsCache = new DataCache(
    async () => this.fetchTrendingItems(),
    TRENDING_ITEMS_CACHE_TTL_MS,
    true,
  );

  private homePageStatsCache = new DataCache<HomePageStats>(
    async () => this.fetchHomePageStats(),
    HOME_PAGE_STATS_CACHE_TTL_MS,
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
        WHERE ti.completed = true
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
  private async fetchTrendingItems() {
    const since = subHours(new Date(), 24);
    const volumeRows = await this.prisma.$queryRaw<
      { item_details_id: string; volume: number }[]
    >`
        SELECT
            ti.item_details_id,
            CAST(SUM(ti.quantity) AS INTEGER) AS volume
        FROM trade_item ti
        WHERE ti.completed = true
          AND ti.created_at >= ${since}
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
      if (!item) return [];
      return [{ ...item, volume }];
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

  /**
   * Price history for the last N days, sliced from the cached full range.
   * When `days` is omitted, returns the full cached range (all-time).
   *
   * Snapshots are sparse (only recorded when price changes). If no snapshot
   * falls on the boundary day, the last known price before the window is
   * prepended — stamped at `since` — so there's always a start-of-window value.
   */
  async getPriceHistory(itemDetailsId: string, days?: number) {
    const all = await this.priceHistoryCaches.get(itemDetailsId);
    if (days === undefined) return all;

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
    const all = await this.tradeVolumeCaches.get(itemDetailsId);
    return all.slice(-days);
  }

  /**
   * Stock history for an item over the last N days: a bucketed point series
   * plus a time-weighted summary.
   *
   * Uncached, unlike the price and volume history either side of it — this is
   * a low-traffic admin view of live inventory.
   */
  async getStockHistory(
    itemDetailsId: ItemDetails["id"],
    days: number = 7,
  ): Promise<StockHistoryResponseDto> {
    const item = await this.prisma.itemDetails.findUnique({
      where: { id: itemDetailsId },
      select: { id: true },
    });
    if (!item) throw new NotFoundException("Item not found");

    const since = subDays(new Date(), days);
    const windowed = this.stockHistoryWindow(itemDetailsId, since);

    const [points, [summary]] = await Promise.all([
      this.fetchStockHistoryPoints(windowed, since, days),
      this.fetchStockHistorySummary(windowed),
    ]);

    return { summary, points };
  }

  /**
   * Window rows: everything after `since`, prefixed with the last row at or
   * before it, restamped to `since`.
   *
   * Without that prefix an item pinned stocked-out for a fortnight — which
   * writes no rows at all — renders as an empty chart.
   */
  private stockHistoryWindow(itemDetailsId: ItemDetails["id"], since: Date) {
    return Prisma.sql`
      -- 1 row prefix: the last state at or before 'since', restamped to 'since'
      (
        SELECT
          ${since}::timestamptz AS captured_at,
          s.app_available_quantity, s.user_available_quantity,
          s.inventory_quantity, s.inventory_quantity_online, s.stock_limit,
          s.in_progress_app_quantity, s.in_progress_user_quantity,
          p.market_price, p.buy_price, p.sell_price
        FROM item_stock_snapshot s
        JOIN price p ON p.id = s.price_id
        WHERE s.item_details_id = ${itemDetailsId} AND s.captured_at <= ${since}
        ORDER BY s.captured_at DESC
        LIMIT 1
      )
      UNION ALL
      -- All rows after 'since' (order not guaranted, consumers must sort)
      (
        SELECT
          s.captured_at,
          s.app_available_quantity, s.user_available_quantity,
          s.inventory_quantity, s.inventory_quantity_online, s.stock_limit,
          s.in_progress_app_quantity, s.in_progress_user_quantity,
          p.market_price, p.buy_price, p.sell_price
        FROM item_stock_snapshot s
        JOIN price p ON p.id = s.price_id
        WHERE s.item_details_id = ${itemDetailsId} AND s.captured_at > ${since}
      )
    `;
  }

  /**
   * Bucketed series, aligned to the window start.
   *
   * Availability aggregates with MIN, not AVG: a stockout lasting seconds
   * inside an hour-long bucket has to survive. Everything else takes the
   * bucket's last value, being point-in-time state.
   */
  private fetchStockHistoryPoints(
    windowed: Prisma.Sql,
    since: Date,
    days: number,
  ) {
    const bucket = `${this.stockHistoryBucketMinutes(days)} minutes`;

    return this.prisma.$queryRaw<StockHistoryPointResponseDto[]>`
      WITH windowed AS (${windowed})
      SELECT
        date_bin(${bucket}::interval, captured_at, ${since}::timestamptz) AS "capturedAt",
        MIN(app_available_quantity) AS "appAvailableQuantity",
        MIN(user_available_quantity) AS "userAvailableQuantity",
        (array_agg(inventory_quantity ORDER BY captured_at DESC))[1]
          AS "inventoryQuantity",
        (array_agg(inventory_quantity_online ORDER BY captured_at DESC))[1]
          AS "inventoryQuantityOnline",
        (array_agg(stock_limit ORDER BY captured_at DESC))[1]
          AS "stockLimit",
        (array_agg(in_progress_app_quantity ORDER BY captured_at DESC))[1]
          AS "inProgressAppQuantity",
        (array_agg(in_progress_user_quantity ORDER BY captured_at DESC))[1]
          AS "inProgressUserQuantity",
        -- Not ::float8 like the summary's ratios: numeric(1000,2) is exact and
        -- reaches JS as a Decimal, where float8 would round to ~16 digits
        (array_agg(market_price ORDER BY captured_at DESC))[1]
          AS "marketPrice",
        (array_agg(buy_price ORDER BY captured_at DESC))[1] AS "buyPrice",
        (array_agg(sell_price ORDER BY captured_at DESC))[1] AS "sellPrice"
      FROM windowed
      GROUP BY 1
      ORDER BY 1 ASC
    `;
  }

  /**
   * Headline ratios, weighted by how long each state held rather than by how
   * many rows recorded it — a row's weight is the gap to the next one, and
   * snapshots are written on change, so row counts would measure churn.
   */
  private fetchStockHistorySummary(windowed: Prisma.Sql) {
    return this.prisma.$queryRaw<[StockHistorySummaryResponseDto]>`
      WITH windowed AS (${windowed}),
      spans AS (
        SELECT
          app_available_quantity, user_available_quantity, stock_limit,
          EXTRACT(EPOCH FROM (
            COALESCE(LEAD(captured_at) OVER (ORDER BY captured_at), now()) - captured_at
          )) AS duration
        FROM windowed
      )
      SELECT
        COALESCE(
          SUM(duration) FILTER (WHERE app_available_quantity = 0) / NULLIF(SUM(duration), 0), 0
        )::float8 AS "stockedOutRatio",
        COALESCE(
          SUM(duration) FILTER (WHERE user_available_quantity = 0) / NULLIF(SUM(duration), 0), 0
        )::float8 AS "saturatedRatio",
        -- Denominator filtered to match the numerator: a zero-limit span nulls its own
        -- term, and leaving its duration in the divisor drags the average toward 0
        COALESCE(
          SUM(duration * (stock_limit - user_available_quantity)::float8 / NULLIF(stock_limit, 0))
            / NULLIF(SUM(duration) FILTER (WHERE stock_limit > 0), 0), 0
        )::float8 AS "avgFillRatio"
      FROM spans
    `;
  }

  /** Smallest bucket that keeps the window inside the point budget. */
  private stockHistoryBucketMinutes(days: number) {
    const minutes = days * 24 * 60;
    return (
      STOCK_HISTORY_BUCKET_MINUTES.find(
        (width) => minutes / width <= STOCK_HISTORY_MAX_POINTS,
      ) ?? STOCK_HISTORY_BUCKET_MINUTES.at(-1)
    );
  }

  /**
   * Fetches every price snapshot for an item. Cache holds the full series so
   * the `ALL` range can return all-time data and the day-bounded ranges
   * (7/30/90/365) slice from the same source.
   * Sparse list — no zero-fill, since "no snapshot on day X" ≠ "price was 0".
   */
  private async fetchPriceHistory(itemDetailsId: string) {
    const item = await this.prisma.itemDetails.findUnique({
      where: { id: itemDetailsId },
      select: { id: true },
    });
    if (!item) throw new NotFoundException("Item not found");

    return this.prisma.price.findMany({
      where: { itemDetailsId },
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
          DATE(ti.created_at) AS date,
          SUM(CASE WHEN ti.trade_role = 'APP' THEN ti.quantity ELSE 0 END) AS buys,
          SUM(CASE WHEN ti.trade_role = 'USER' THEN ti.quantity ELSE 0 END) AS sells
        FROM trade_item ti
        WHERE ti.completed = true
          AND ti.item_details_id = ${itemDetailsId}
          AND ti.created_at >= ${since}
        GROUP BY DATE(ti.created_at)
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
