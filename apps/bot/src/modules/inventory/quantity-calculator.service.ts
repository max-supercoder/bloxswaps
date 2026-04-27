import {
  BotTradeStatus,
  type Prisma,
  TradeRole,
  TradeStatus,
} from "@bloxswaps/database";
import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

/**
 * QuantityCalculator Service
 *
 * Centralized service for calculating and maintaining item quantities.
 * Ensures consistency between totalQuantity and availableQuantity fields.
 */
@Injectable()
export class QuantityCalculatorService {
  private readonly logger = new Logger(QuantityCalculatorService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Calculate real available quantity for a specific item
   * @param itemDetailsId Item ID to calculate for
   * @param transaction Optional Prisma transaction to use
   * @returns Real available quantity (totalInBots - totalInTrades)
   */
  async calculateAvailableQuantity(
    itemDetailsId: string,
    transaction?: Prisma.TransactionClient,
  ): Promise<number> {
    const client = transaction || this.prisma;

    // Query bot_trade first (small IN_PROGRESS set) to avoid scanning the large trade_item table
    const [botInventoryTotal, inProgressBotTrades] = await Promise.all([
      client.botInventory.aggregate({
        where: { itemDetailsId, bot: { enabled: true } },
        _sum: { quantity: true },
      }),
      client.botTrade.findMany({
        where: {
          status: BotTradeStatus.IN_PROGRESS,
          trade: { status: TradeStatus.IN_PROGRESS },
        },
        select: {
          items: {
            where: { tradeRole: TradeRole.APP, itemDetailsId },
            select: { quantity: true },
          },
        },
      }),
    ]);

    const totalInBots = botInventoryTotal._sum?.quantity || 0;
    const totalInTrades = inProgressBotTrades.reduce(
      (sum, bt) => sum + bt.items.reduce((s, item) => s + item.quantity, 0),
      0,
    );

    return Math.max(0, totalInBots - totalInTrades);
  }

  /**
   * Calculate total quantity for a specific item (sum of all bot inventories)
   * @param itemDetailsId Item ID to calculate for
   * @param transaction Optional Prisma transaction to use
   * @returns Total quantity across all bots
   */
  async calculateTotalQuantity(
    itemDetailsId: string,
    transaction?: Prisma.TransactionClient,
  ): Promise<number> {
    const client = transaction || this.prisma;

    const result = await client.botInventory.aggregate({
      where: { itemDetailsId, bot: { enabled: true } },
      _sum: { quantity: true },
    });

    return result._sum?.quantity || 0;
  }

  /**
   * Recompute totalQuantity and availableQuantity for the given items from
   * ground truth (bot_inventory sum, in-progress APP trade_item sum).
   *
   * Single atomic UPDATE — reading and writing in one statement holds the
   * item_details row lock across the subquery evaluation, so a concurrent
   * per-trade writer cannot slip between our read and write and get
   * clobbered (overstock race the old loop-in-transaction version had).
   */
  async updateMultipleItemQuantities(itemDetailsIds: string[]) {
    if (itemDetailsIds.length === 0) return [];

    // Deterministic lock order across concurrent recalcs.
    const sortedIds = [...itemDetailsIds].sort((a, b) => a.localeCompare(b));

    const rows = await this.prisma.$queryRaw<
      { id: string; total_quantity: number; available_quantity: number }[]
    >`
      UPDATE item_details AS d
      SET
        total_quantity = sub.total_qty,
        available_quantity = sub.available_qty
      FROM (
        SELECT
          d.id AS id,
          COALESCE(bot_totals.total, 0)::int AS total_qty,
          GREATEST(
            0,
            COALESCE(bot_totals.total, 0) - COALESCE(reserved.total, 0)
          )::int AS available_qty
        FROM item_details d
        LEFT JOIN (
          SELECT bi.item_details_id, SUM(bi.quantity)::int AS total
          FROM bot_inventory bi
          JOIN bot b ON b.id = bi.bot_id AND b.enabled = true
          WHERE bi.item_details_id = ANY(${sortedIds}::text[])
          GROUP BY bi.item_details_id
        ) bot_totals ON bot_totals.item_details_id = d.id
        LEFT JOIN (
          SELECT ti.item_details_id, SUM(ti.quantity)::int AS total
          FROM trade_item ti
          JOIN bot_trade bt ON bt.id = ti.bot_trade_id AND bt.status = 'IN_PROGRESS'
          JOIN trade t ON t.id = bt.trade_id AND t.status = 'IN_PROGRESS'
          WHERE ti.item_details_id = ANY(${sortedIds}::text[]) AND ti.trade_role = 'APP'
          GROUP BY ti.item_details_id
        ) reserved ON reserved.item_details_id = d.id
        WHERE d.id = ANY(${sortedIds}::text[])
      ) sub
      WHERE d.id = sub.id
      RETURNING d.id, d.total_quantity, d.available_quantity
    `;

    return rows.map((r) => ({
      itemId: r.id,
      totalQuantity: r.total_quantity,
      availableQuantity: r.available_quantity,
    }));
  }

  /**
   * Calculate and update quantities for ALL items in the database
   * @returns Summary of updates performed
   */
  async updateAllItemQuantities() {
    try {
      // Get all items in a single query
      const allItems = await this.prisma.itemDetails.findMany({
        select: { id: true, inGameName: true },
      });

      // Update all items using optimized batch processing
      const results = await this.updateMultipleItemQuantities(
        allItems.map((item) => item.id),
      );

      this.logger.log(
        `Full quantity recalculation completed. ${results.length} items processed.`,
      );

      return {
        success: true,
        itemsProcessed: results.length,
        results,
      };
    } catch (error) {
      this.logger.error("Failed to update all item quantities:", error);
      return {
        success: false,
        error:
          error instanceof Error ? error.message : "Unknown error occurred",
        itemsProcessed: 0,
        results: [],
      };
    }
  }

  /**
   * Get quantity discrepancies (items where stored values don't match calculated values)
   * @returns Array of items with quantity discrepancies
   */
  async getQuantityDiscrepancies() {
    const allItems = await this.prisma.itemDetails.findMany({
      select: {
        id: true,
        inGameName: true,
        totalQuantity: true,
        availableQuantity: true,
      },
    });

    const discrepancies: Array<{
      itemId: string;
      itemName: string;
      storedTotal: number;
      calculatedTotal: number;
      storedAvailable: number;
      calculatedAvailable: number;
      totalDiff: number;
      availableDiff: number;
    }> = [];
    const BATCH_SIZE = 20; // Process in smaller batches for discrepancy checking

    // Process items in batches to avoid connection pool exhaustion
    for (let i = 0; i < allItems.length; i += BATCH_SIZE) {
      const batch = allItems.slice(i, i + BATCH_SIZE);

      // Use a single transaction for each batch
      const batchDiscrepancies = await this.prisma.$transaction(async (tx) => {
        const batchResults: typeof discrepancies = [];

        for (const item of batch) {
          const [calculatedTotal, calculatedAvailable] = await Promise.all([
            this.calculateTotalQuantity(item.id, tx),
            this.calculateAvailableQuantity(item.id, tx),
          ]);

          if (
            item.totalQuantity !== calculatedTotal ||
            item.availableQuantity !== calculatedAvailable
          ) {
            batchResults.push({
              itemId: item.id,
              itemName: item.inGameName,
              storedTotal: item.totalQuantity,
              calculatedTotal,
              storedAvailable: item.availableQuantity,
              calculatedAvailable,
              totalDiff: calculatedTotal - item.totalQuantity,
              availableDiff: calculatedAvailable - item.availableQuantity,
            });
          }
        }

        return batchResults;
      });

      discrepancies.push(...batchDiscrepancies);
    }

    return discrepancies;
  }
}
