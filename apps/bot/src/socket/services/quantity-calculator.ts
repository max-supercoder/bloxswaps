import { prisma } from '@bloxswaps/database';

/**
 * QuantityCalculator Service
 * 
 * Centralized service for calculating and maintaining item quantities.
 * Ensures consistency between totalQuantity and availableQuantity fields.
 */
export const quantityCalculator = {

  /**
   * Calculate real available quantity for a specific item
   * @param itemDetailsId Item ID to calculate for
   * @param transaction Optional Prisma transaction to use
   * @returns Real available quantity (totalInBots - totalInTrades)
   */
  calculateAvailableQuantity: async (itemDetailsId: string, transaction?: any): Promise<number> => {
    const client = transaction || prisma;

    // Use a single transaction to get both values efficiently
    const [botInventoryTotal, tradeQuantityTotal] = await Promise.all([
      client.botInventory.aggregate({
        where: { itemDetailsId },
        _sum: { quantity: true }
      }),
      client.tradeItem.aggregate({
        where: {
          itemDetailsId,
          Trade: { status: 'IN_PROGRESS' }
        },
        _sum: { quantity: true }
      })
    ]);

    const totalInBots = botInventoryTotal._sum?.quantity || 0;
    const totalInTrades = tradeQuantityTotal._sum?.quantity || 0;

    return Math.max(0, totalInBots - totalInTrades);
  },

  /**
   * Calculate total quantity for a specific item (sum of all bot inventories)
   * @param itemDetailsId Item ID to calculate for
   * @param transaction Optional Prisma transaction to use
   * @returns Total quantity across all bots
   */
  calculateTotalQuantity: async (itemDetailsId: string, transaction?: any): Promise<number> => {
    const client = transaction || prisma;

    const result = await client.botInventory.aggregate({
      where: { itemDetailsId },
      _sum: { quantity: true }
    });

    return result._sum?.quantity || 0;
  },

  /**
   * Calculate and update quantities for a specific item
   * @param itemDetailsId Item ID to update
   * @returns Updated quantities
   */
  updateItemQuantities: async (itemDetailsId: string) => {
    return await prisma.$transaction(async (tx) => {
      const [totalQuantity, availableQuantity] = await Promise.all([
        quantityCalculator.calculateTotalQuantity(itemDetailsId, tx),
        quantityCalculator.calculateAvailableQuantity(itemDetailsId, tx)
      ]);

      // Validation: Ensure quantities are non-negative
      if (totalQuantity < 0) {
        console.error(`Invalid total quantity calculated for item ${itemDetailsId}: ${totalQuantity}`);
        throw new Error(`Total quantity cannot be negative: ${totalQuantity}`);
      }

      if (availableQuantity < 0) {
        console.error(`Invalid available quantity calculated for item ${itemDetailsId}: ${availableQuantity}`);
        throw new Error(`Available quantity cannot be negative: ${availableQuantity}`);
      }

      // Validation: Available quantity should never exceed total quantity
      if (availableQuantity > totalQuantity) {
        console.error(`Available quantity exceeds total quantity for item ${itemDetailsId}: available=${availableQuantity}, total=${totalQuantity}`);
        throw new Error(`Available quantity (${availableQuantity}) cannot exceed total quantity (${totalQuantity})`);
      }

      await tx.itemDetails.update({
        where: { id: itemDetailsId },
        data: {
          totalQuantity,
          availableQuantity
        }
      });

      return { totalQuantity, availableQuantity };
    });
  },

  /**
   * Calculate and update quantities for multiple items
   * @param itemDetailsIds Array of item IDs to update
   * @returns Array of updated quantities
   */
  updateMultipleItemQuantities: async (itemDetailsIds: string[]) => {
    // Process items in batches to avoid overwhelming the connection pool
    const BATCH_SIZE = 10;
    const results: Array<{ itemId: string; totalQuantity: number; availableQuantity: number }> = [];

    for (let i = 0; i < itemDetailsIds.length; i += BATCH_SIZE) {
      const batch = itemDetailsIds.slice(i, i + BATCH_SIZE);

      // Process each batch in a single transaction
      const batchResults = await prisma.$transaction(async (tx) => {
        const batchPromises = batch.map(async (itemId) => {
          const [totalQuantity, availableQuantity] = await Promise.all([
            quantityCalculator.calculateTotalQuantity(itemId, tx),
            quantityCalculator.calculateAvailableQuantity(itemId, tx)
          ]);

          // Validation: Ensure quantities are non-negative
          if (totalQuantity < 0) {
            console.error(`Invalid total quantity calculated for item ${itemId}: ${totalQuantity}`);
            throw new Error(`Total quantity cannot be negative: ${totalQuantity}`);
          }

          if (availableQuantity < 0) {
            console.error(`Invalid available quantity calculated for item ${itemId}: ${availableQuantity}`);
            throw new Error(`Available quantity cannot be negative: ${availableQuantity}`);
          }

          // Validation: Available quantity should never exceed total quantity
          if (availableQuantity > totalQuantity) {
            console.error(`Available quantity exceeds total quantity for item ${itemId}: available=${availableQuantity}, total=${totalQuantity}`);
            throw new Error(`Available quantity (${availableQuantity}) cannot exceed total quantity (${totalQuantity})`);
          }

          await tx.itemDetails.update({
            where: { id: itemId },
            data: {
              totalQuantity,
              availableQuantity
            }
          });

          return { itemId, totalQuantity, availableQuantity };
        });

        return Promise.all(batchPromises);
      });

      results.push(...batchResults);
    }

    return results;
  },

  /**
   * Calculate and update quantities for ALL items in the database
   * @returns Summary of updates performed
   */
  updateAllItemQuantities: async () => {
    try {
      console.log('Starting full quantity recalculation...');

      // Get all items in a single query
      const allItems = await prisma.itemDetails.findMany({
        select: { id: true, inGameName: true }
      });

      console.log(`Found ${allItems.length} items to process`);

      // Update all items using optimized batch processing
      const results = await quantityCalculator.updateMultipleItemQuantities(
        allItems.map(item => item.id)
      );

      // Calculate corrections made
      const corrections = results.filter(result => {
        const item = allItems.find(i => i.id === result.itemId);
        return item; // Just count all as potentially corrected
      });

      console.log(`Full quantity recalculation completed. ${results.length} items processed.`);

      return {
        success: true,
        itemsProcessed: results.length,
        corrections: corrections.length,
        results
      };

    } catch (error) {
      console.error('Failed to update all item quantities:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
        itemsProcessed: 0,
        corrections: 0,
        results: []
      };
    }
  },

  /**
   * Get quantity discrepancies (items where stored values don't match calculated values)
   * @returns Array of items with quantity discrepancies
   */
  getQuantityDiscrepancies: async () => {
    const allItems = await prisma.itemDetails.findMany({
      select: {
        id: true,
        inGameName: true,
        totalQuantity: true,
        availableQuantity: true
      }
    });

    const discrepancies = [];
    const BATCH_SIZE = 20; // Process in smaller batches for discrepancy checking

    // Process items in batches to avoid connection pool exhaustion
    for (let i = 0; i < allItems.length; i += BATCH_SIZE) {
      const batch = allItems.slice(i, i + BATCH_SIZE);

      // Use a single transaction for each batch
      const batchDiscrepancies = await prisma.$transaction(async (tx) => {
        const batchResults = [];

        for (const item of batch) {
          const [calculatedTotal, calculatedAvailable] = await Promise.all([
            quantityCalculator.calculateTotalQuantity(item.id, tx),
            quantityCalculator.calculateAvailableQuantity(item.id, tx)
          ]);

          if (item.totalQuantity !== calculatedTotal || item.availableQuantity !== calculatedAvailable) {
            batchResults.push({
              itemId: item.id,
              itemName: item.inGameName,
              storedTotal: item.totalQuantity,
              calculatedTotal,
              storedAvailable: item.availableQuantity,
              calculatedAvailable,
              totalDiff: calculatedTotal - item.totalQuantity,
              availableDiff: calculatedAvailable - item.availableQuantity
            });
          }
        }

        return batchResults;
      });

      discrepancies.push(...batchDiscrepancies);
    }

    return discrepancies;
  }
}; 