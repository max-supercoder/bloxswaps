/**
 * Bot Inventory Service
 * Handles operations related to managing and retrieving the game bot's inventory
 */

import { prisma } from '../../db/prisma.js';
import { 
  BaseItemSchema,
  BotInventorySchema 
} from '../../schemas/index.js';
import { BaseItem } from '../../types/structure.types.js';

export const inventoryService = {
  /**
   * Recalculates the total quantity for each item across all bots
   * @param itemIds Optional array of item IDs to recalculate (if not provided, recalculates all items)
   * @returns Object indicating success status
   */
  recalculateTotalQuantities: async (itemIds?: string[]): Promise<{ success: boolean }> => {
    try {
      // Use a more efficient approach to avoid deadlocks
      if (itemIds && itemIds.length > 0) {
        // Process items in batches to reduce lock contention
        const batchSize = 10;
        for (let i = 0; i < itemIds.length; i += batchSize) {
          const batch = itemIds.slice(i, i + batchSize);
          
          // Get the sum of quantities for each item in this batch
          const itemQuantities = await prisma.botInventory.groupBy({
            by: ['itemId'],
            where: {
              itemId: {
                in: batch
              }
            },
            _sum: {
              quantity: true
            }
          });
          
          // Update each item with its total quantity
          for (const item of itemQuantities) {
            await prisma.itemDetails.update({
              where: { id: item.itemId },
              data: { totalQuantity: item._sum.quantity || 0 }
            });
          }
          
          // Handle items that might not have any inventory entries
          const processedIds = itemQuantities.map(item => item.itemId);
          const missingIds = batch.filter(id => !processedIds.includes(id));
          
          if (missingIds.length > 0) {
            await prisma.itemDetails.updateMany({
              where: { id: { in: missingIds } },
              data: { totalQuantity: 0 }
            });
          }
        }
      } else {
        // For all items, use a more direct approach
        const allItems = await prisma.itemDetails.findMany({
          select: { id: true }
        });
        
        // Recursively call this function with batches of item IDs
        const allItemIds = allItems.map(item => item.id);
        return await inventoryService.recalculateTotalQuantities(allItemIds);
      }
      
      return { success: true };
    } catch (error) {
      console.error('Failed to recalculate total quantities:', error);
      throw error;
    }
  },

  bulkUpsertItemDetails: async (items: unknown[], updateTotals = true) => {
    try {
      const validatedItems = items.map(item => BaseItemSchema.parse(item)) as BaseItem[];
      const updatedItemIds: string[] = [];

      // First create/update the items with valid items only
      const validItems = validatedItems.filter(item => !!item.inGameName);
      
      // Prepare data for createMany with all required fields
      const createData = validItems.map(({ quantity, totalQuantity, ...item }) => ({
        inGameName: item.inGameName,
        displayName: item.displayName || item.inGameName,
        category: item.category,
        assetId: item.assetId || item.inGameName,
        rarity: item.rarity
      }));
      
      await prisma.itemDetails.createMany({
        data: createData,
        skipDuplicates: true
      });

      // Then update each item individually to handle existing items
      const updatePromises = validItems.map(async ({ quantity, ...item }) => {
        const updateData: any = {
          displayName: item.displayName || item.inGameName,
          category: item.category,
          assetId: item.assetId || item.inGameName,
          rarity: item.rarity
        };
        
        // If totalQuantity is provided and updateTotals is true, update it directly
        if (updateTotals && item.totalQuantity !== undefined) {
          updateData.totalQuantity = item.totalQuantity;
        }
        
        const updatedItem = await prisma.itemDetails.update({
          where: { inGameName: item.inGameName },
          data: updateData
        });
        
        updatedItemIds.push(updatedItem.id);
        return updatedItem;
      });
      
      await Promise.all(updatePromises);

      // If updateTotals is true but no totalQuantity was provided, recalculate
      // Do this AFTER the transaction completes to avoid deadlocks
      if (updateTotals && validatedItems.some(item => item.totalQuantity === undefined)) {
        // Use setTimeout to ensure this runs after the current execution context
        setTimeout(() => {
          inventoryService.recalculateTotalQuantities(updatedItemIds)
            .catch((err: Error) => console.error('Error in delayed recalculation:', err));
        }, 100);
      }
    } catch (error) {
      console.error('Failed to upsert item details:', error);
      throw error;
    }
  },

/**
 * Sync bot inventory quantities using inGameName and botId
 * @param items Array of items with inGameName, quantity, and botId
 * @param updateTotals Whether to update total quantities after syncing (defaults to true)
 * @returns Array of updated inventory items
 */
updateBotInventory: async (items: unknown[], updateTotals = true) => {
  try {
    const validatedItems = items.map(item => BotInventorySchema.parse(item));
    const updatedItemIds = new Set<string>();
    
    const results = await prisma.$transaction(async (tx) => {
      const transactionResults = [];
    
      for (const { id, name, inventory, game } of validatedItems) {
        const bot = await tx.bot.upsert({
          where: { id },
          create: { id, name: name ?? "", game: game },
          update: { game, ...(name ? { name } : {}) }
        });

        const currentInventory = new Set(
          inventory.map(item => item.inGameName)
        );

        for (const item of inventory) {
          const itemDetail = await tx.itemDetails.upsert({
            where: { inGameName: item.inGameName },
            update: { category: item.category },
            create: {
              inGameName: item.inGameName,
              category: item.category,
              assetId: "", 
              displayName: "", 
              rarity: item.rarity
            }
          });

          // Add to the set of updated item IDs
          updatedItemIds.add(itemDetail.id);

          const botInventory = await tx.botInventory.upsert({
            where: {
              botId_itemId: {
                botId: bot.id,
                itemId: itemDetail.id
              }
            },
            update: { quantity: item.quantity },
            create: {
              botId: bot.id,
              itemId: itemDetail.id,
              quantity: item.quantity,
            }
          });

          transactionResults.push(botInventory);
        }

        // Set quantity to 0 for items not in current inventory
        if (currentInventory.size > 0) {
          const itemsToZero = await tx.botInventory.findMany({
            where: {
              botId: bot.id,
              item: {
                inGameName: {
                  notIn: Array.from(currentInventory)
                }
              }
            },
            select: {
              itemId: true
            }
          });
          
          // Add these items to the set of updated item IDs
          itemsToZero.forEach(item => updatedItemIds.add(item.itemId));
          
          await tx.botInventory.updateMany({
            where: {
              botId: bot.id,
              item: {
                inGameName: {
                  notIn: Array.from(currentInventory)
                }
              }
            },
            data: { quantity: 0 }
          });
        }
      }

      return transactionResults;
    });

    // If updateTotals is true, recalculate total quantities AFTER the transaction completes
    if (updateTotals && updatedItemIds.size > 0) {
      // Use setTimeout to ensure this runs after the current execution context
      setTimeout(() => {
        inventoryService.recalculateTotalQuantities(Array.from(updatedItemIds))
          .catch((err: Error) => console.error('Error in delayed recalculation:', err));
      }, 100);
    }

    return results;
  } catch (error) {
    console.error('Failed to update bot inventory:', error);
    throw error;
  }
}
};
