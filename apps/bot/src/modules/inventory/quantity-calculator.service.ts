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
   * Calculate and update quantities for a specific item
   * @param itemDetailsId Item ID to update
   * @returns Updated quantities
   */
  async updateItemQuantities(itemDetailsId: string) {
    return await this.prisma.$transaction(async (tx) => {
      const [totalQuantity, availableQuantity] = await Promise.all([
        this.calculateTotalQuantity(itemDetailsId, tx),
        this.calculateAvailableQuantity(itemDetailsId, tx),
      ]);

      // Validation: Ensure quantities are non-negative
      if (totalQuantity < 0)
        throw new Error(`Total quantity cannot be negative: ${totalQuantity}`);

      if (availableQuantity < 0)
        throw new Error(
          `Available quantity cannot be negative: ${availableQuantity}`,
        );

      // Validation: Available quantity should never exceed total quantity
      if (availableQuantity > totalQuantity)
        throw new Error(
          `Available quantity (${availableQuantity}) cannot exceed total quantity (${totalQuantity})`,
        );

      await tx.itemDetails.update({
        where: { id: itemDetailsId },
        data: {
          totalQuantity,
          availableQuantity,
        },
      });

      return { totalQuantity, availableQuantity };
    });
  }

  /**
   * Calculate and update quantities for multiple items
   * @param itemDetailsIds Array of item IDs to update
   * @returns Array of updated quantities
   */
  async updateMultipleItemQuantities(itemDetailsIds: string[]) {
    // Process items in batches to avoid overwhelming the connection pool
    const BATCH_SIZE = 10;
    const results: Array<{
      itemId: string;
      totalQuantity: number;
      availableQuantity: number;
    }> = [];

    for (let i = 0; i < itemDetailsIds.length; i += BATCH_SIZE) {
      const batch = itemDetailsIds.slice(i, i + BATCH_SIZE);

      // Process each batch in a single transaction
      const batchResults = await this.prisma.$transaction(async (tx) => {
        const batchPromises = batch.map(async (itemId) => {
          const [totalQuantity, availableQuantity] = await Promise.all([
            this.calculateTotalQuantity(itemId, tx),
            this.calculateAvailableQuantity(itemId, tx),
          ]);

          // Validation: Ensure quantities are non-negative
          if (totalQuantity < 0)
            throw new Error(
              `Total quantity cannot be negative: ${totalQuantity}`,
            );

          if (availableQuantity < 0)
            throw new Error(
              `Available quantity cannot be negative: ${availableQuantity}`,
            );

          // Validation: Available quantity should never exceed total quantity
          if (availableQuantity > totalQuantity)
            throw new Error(
              `Available quantity (${availableQuantity}) cannot exceed total quantity (${totalQuantity})`,
            );

          await tx.itemDetails.update({
            where: { id: itemId },
            data: {
              totalQuantity,
              availableQuantity,
            },
          });

          return { itemId, totalQuantity, availableQuantity };
        });

        return Promise.all(batchPromises);
      });

      results.push(...batchResults);
    }

    return results;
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
