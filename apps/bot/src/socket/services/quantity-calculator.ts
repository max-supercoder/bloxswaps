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
   * @returns Real available quantity (totalInBots - totalInTrades)
   */
  calculateAvailableQuantity: async (itemDetailsId: string): Promise<number> => {
    // Get total quantity from all bot inventories
    const botInventoryTotal = await prisma.botInventory.aggregate({
      where: { itemDetailsId },
      _sum: { quantity: true }
    });

    // Get quantity currently in active trades
    const tradeQuantityTotal = await prisma.tradeItem.aggregate({
      where: {
        itemDetailsId,
        Trade: { status: 'IN_PROGRESS' }
      },
      _sum: { quantity: true }
    });

    const totalInBots = botInventoryTotal._sum?.quantity || 0;
    const totalInTrades = tradeQuantityTotal._sum?.quantity || 0;

    return Math.max(0, totalInBots - totalInTrades);
  },

  /**
   * Calculate total quantity for a specific item (sum of all bot inventories)
   * @param itemDetailsId Item ID to calculate for
   * @returns Total quantity across all bots
   */
  calculateTotalQuantity: async (itemDetailsId: string): Promise<number> => {
    const result = await prisma.botInventory.aggregate({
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
    const [totalQuantity, availableQuantity] = await Promise.all([
      quantityCalculator.calculateTotalQuantity(itemDetailsId),
      quantityCalculator.calculateAvailableQuantity(itemDetailsId)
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

    await prisma.itemDetails.update({
      where: { id: itemDetailsId },
      data: {
        totalQuantity,
        availableQuantity
      }
    });

    return { totalQuantity, availableQuantity };
  },

  /**
   * Calculate and update quantities for multiple items
   * @param itemDetailsIds Array of item IDs to update
   * @returns Array of updated quantities
   */
  updateMultipleItemQuantities: async (itemDetailsIds: string[]) => {
    const updatePromises = itemDetailsIds.map(async (itemId) => {
      const quantities = await quantityCalculator.updateItemQuantities(itemId);
      return { itemId, ...quantities };
    });

    return Promise.all(updatePromises);
  },

  /**
   * Calculate and update quantities for ALL items in the database
   * @returns Summary of updates performed
   */
  updateAllItemQuantities: async () => {
    try {
      console.log('Starting full quantity recalculation...');
      
      // Get all items
      const allItems = await prisma.itemDetails.findMany({
        select: { id: true, inGameName: true }
      });

      // Update all items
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

    for (const item of allItems) {
      const [calculatedTotal, calculatedAvailable] = await Promise.all([
        quantityCalculator.calculateTotalQuantity(item.id),
        quantityCalculator.calculateAvailableQuantity(item.id)
      ]);

      if (item.totalQuantity !== calculatedTotal || item.availableQuantity !== calculatedAvailable) {
        discrepancies.push({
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

    return discrepancies;
  }
}; 