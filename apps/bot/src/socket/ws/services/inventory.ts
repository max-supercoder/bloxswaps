import { ItemDetails, prisma } from '@bloxswaps/database';
import { z } from 'zod';
import { getAssetThumbnails } from '../../../bot-management/socials/index.js';
import { BotInventorySchema, ItemDetailsSchema, UserInventorySchema } from '../../../schemas/index.js';
import { quantityCalculator } from '../../socketio/services/quantity-calculator.js';
import { userService } from './user.js';

// This file will be moved to communication/services/inventory.ts

export const inventoryService = {

  /**
   * Bulk create or update item details without touching bot inventory
   * @param data Dictionary of item details
   * @returns Boolean indicating success
   */
  storeItemDetails: async (data: { items: Record<string, ItemDetails> }) => {
    try {
      if (!data.items) {
        throw new Error('Invalid items format - no items provided');
      }

      // Extract all assetIds for thumbnail fetching
      const assetIds: number[] = [];

      // Collect all asset IDs
      Object.entries(data.items).forEach(([_, item]) => {
        const assetId = Number(item.assetId);
        if (!isNaN(assetId) && assetId > 0) {
          assetIds.push(assetId);
        }
      });

      // Get thumbnails for all assets at once
      const thumbnailResults = await getAssetThumbnails(assetIds);

      // Create a Map for efficient asset ID to thumbnail lookup
      const thumbnailMap = new Map<number, string>();

      // Map each assetId to its thumbnail  
      assetIds.forEach((assetId, index) => {
        thumbnailMap.set(assetId, thumbnailResults[index]);
      });

      // Prepare items with image URLs
      const updatedItems: Record<string, ItemDetails> = {};

      // Process each item using the asset ID for direct lookup
      Object.entries(data.items).forEach(([itemName, itemDetails]) => {
        const assetId = Number(itemDetails.assetId);

        // Get thumbnail directly using the asset ID
        const imageUrl = thumbnailMap.get(assetId) || "";
        // Add the item with its image URL
        updatedItems[itemName] = {
          ...itemDetails,
          image: imageUrl
        };
      });

      // Database operations (Previously in bulkUpsertItemDetails)
      try {
        // Convert dictionary to array with inGameName
        const itemsArray = Object.entries(updatedItems).map(([inGameName, details]) => ({
          inGameName,
          ...(details as object)
        }));

        const validatedItems = itemsArray.map(item => ItemDetailsSchema.parse(item));
        const updatedItemIds: string[] = [];

        // Process all items with batched upsert operations
        const validItemsToProcess = validatedItems.filter(item => !!item.inGameName);
        const BATCH_SIZE = 15; // Smaller batch size for item details upserts

        for (let i = 0; i < validItemsToProcess.length; i += BATCH_SIZE) {
          const batch = validItemsToProcess.slice(i, i + BATCH_SIZE);

          const batchResults = await prisma.$transaction(async (tx) => {
            const batchPromises = batch.map(async (validItem) => {
              try {
                // Use upsert to handle both create and update cases
                const item = await tx.itemDetails.upsert({
                  where: {
                    inGameName: validItem.inGameName
                  },
                  update: {
                    assetId: validItem.assetId,
                    image: validItem.image
                  },
                  create: {
                    inGameName: validItem.inGameName,
                    displayName: validItem.displayName,
                    type: validItem.type,
                    year: validItem.year,
                    image: validItem.image,
                    assetId: validItem.assetId,
                    rarity: validItem.rarity,
                    chroma: validItem.chroma,
                    stockLimit: 189
                  }
                });

                return item;
              } catch (error) {
                console.error(`Failed to upsert item ${validItem.inGameName}:`, error);
                throw error;
              }
            });

            return Promise.all(batchPromises);
          });

          // Collect all updated item IDs
          batchResults.forEach(item => updatedItemIds.push(item.id));
        }
        return { success: true };
      } catch (error) {
        console.error('Failed to update item details:', error);
        throw error;
      }
    } catch (error: any) {
      console.error('Failed to sync item details', { error, data });
      return { success: false, error: error.message };
    }
  },


  /**
   * Set user inventory
   * @param userId User ID
   * @param inventory Dictionary of inventory items
   */
  updateUserInventory: async (data: z.infer<typeof UserInventorySchema>) => {
    try {
      // Directly use Zod schema validation
      const validatedData = UserInventorySchema.parse(data);

      // First find the user
      const user = await userService.getUser(validatedData.userId);

      // Find the most recent pending inventory request
      const { recentRequestId } = await inventoryService.recentInventoryRequest(validatedData.userId);

      // Update the inventory request to mark it as completed
      if (recentRequestId) {
        await prisma.inventoryRequest.update({
          where: {
            id: recentRequestId
          },
          data: {
            completedAt: new Date()
          }
        });
      }

      // Track item names in the new inventory for later comparison
      const newInventoryItemNames = new Set(Object.keys(validatedData.inventory || {}));

      // Get all existing items that are in the inventory
      const existingItems = await prisma.itemDetails.findMany({
        where: {
          inGameName: {
            in: Array.from(newInventoryItemNames)
          }
        }
      });

      // Create a map for quick lookup
      const existingItemsMap = new Map(
        existingItems.map(item => [item.inGameName, item])
      );

      // Delete all existing user inventory items for this user
      await prisma.userInventory.deleteMany({
        where: {
          userId: user.id
        }
      });

      // Create new inventory entries for each item
      const userInventoryCreate = [];
      for (const [inGameName, quantity] of Object.entries(validatedData.inventory || {})) {
        // Skip if item doesn't exist
        if (!existingItemsMap.has(inGameName)) {
          console.log(`item not found in item details: ${inGameName}`);
          continue;
        }

        const itemDetails = existingItemsMap.get(inGameName);
        if (!itemDetails) {
          console.error(`item not found in item details: ${inGameName}`);
          continue;
        }

        // Create new user inventory entry
        userInventoryCreate.push({
          itemDetailsId: itemDetails.id,
          userId: user.id,
          quantity
        });
      }

      // Batch create all new inventory items
      if (userInventoryCreate.length > 0) {
        await prisma.userInventory.createMany({
          data: userInventoryCreate
        });
      }
      return { success: true };
    } catch (error) {
      console.error('Failed to update user inventory', { error });
      return { success: false };
    }
  },

  /**
   * Update item availability - either increase or decrease the available quantity
   * @param itemsToUpdate Array of objects containing itemDetailsId and quantity
   * @param isDecrease If true, decrease quantities; if false, increase quantities
   */
  updateItemAvailability: async (tx: any, itemsToUpdate: Array<{ itemDetailsId: string, quantity: number }>, isDecrease: boolean) => {

    try {
      // Group items by itemDetailsId and sum their quantities
      const itemQuantityMap = new Map<string, number>();

      itemsToUpdate.forEach(item => {
        const currentTotal = itemQuantityMap.get(item.itemDetailsId) || 0;
        itemQuantityMap.set(item.itemDetailsId, currentTotal + item.quantity);
      });

      // Batch update all items using the grouped quantities
      const updatePromises = Array.from(itemQuantityMap.entries()).map(([itemDetailsId, totalQuantity]) => {

        return tx.itemDetails.update({
          where: { id: itemDetailsId },
          data: {
            availableQuantity: isDecrease
              ? { decrement: totalQuantity }
              : { increment: totalQuantity }
          }
        });
      });

      await Promise.all(updatePromises);

    } catch (error) {
      console.error(`[updateItemAvailability] Error updating item quantities:`, {
        error: error instanceof Error ? error.message : error,
        errorStack: error instanceof Error ? error.stack : undefined,
        itemsToUpdate,
        isDecrease
      });
      throw error; // Re-throw the error for centralized handling
    }
  },

  /**
   * Check if user has a recent inventory request
   * @param userId User ID
   * @returns Boolean indicating if user has a recent request
   */
  recentInventoryRequest: async (userId: string) : Promise<{ recentRequestId?: string, hasPendingRequest: boolean, userId: string }> => {
    try {
      // Check for the most recent request using the Prisma client
      const user = await userService.getUser(userId);
      const recentRequest = await prisma.inventoryRequest.findFirst({
        where: { userId: user.id, completedAt: null },
        orderBy: { createdAt: 'desc' }
      });

      // Only return true if we found a request AND it's not completed
      const hasPendingRequest = recentRequest !== null && recentRequest.completedAt === null;

      return {
        recentRequestId: recentRequest?.id,
        hasPendingRequest,
        userId
      };
    } catch (error) {
      console.error('Failed to check inventory request status', { error, userId });
      return { hasPendingRequest: false, userId };
    }
  },

  /**
   * Sync bot inventory - gets current items, compares with received items, deletes missing items, and updates/creates remaining items
   * @param data Bot inventory data
   */
  syncBotInventory: async (data: z.infer<typeof BotInventorySchema>) => {
    try {
      const validatedData = BotInventorySchema.parse(data);

      // Get all current items for this bot
      const currentBotItems = await prisma.botInventory.findMany({
        where: { botId: validatedData.id },
        include: {
          itemDetails: {
            select: {
              id: true,
              inGameName: true
            }
          }
        }
      });

      // Create maps for efficient lookups
      const currentItemsMap = new Map(
        currentBotItems.map(item => [item.itemDetails.inGameName, {
          botInventoryId: item.id,
          itemDetailsId: item.itemDetailsId,
          currentQuantity: item.quantity,
          itemDetails: item.itemDetails
        }])
      );

      const receivedItemNames = new Set(Object.keys(validatedData.inventory));

      // Find items to remove (exist in DB but not in received inventory)
      const itemsToRemove = currentBotItems.filter(item =>
        !receivedItemNames.has(item.itemDetails.inGameName)
      );

      const removedItemDetailsIds: string[] = [];

      // Handle item removal
      if (itemsToRemove.length > 0) {
        removedItemDetailsIds.push(...itemsToRemove.map(item => item.itemDetailsId));

        // Delete removed items from bot inventory
        await prisma.botInventory.deleteMany({
          where: {
            botId: validatedData.id,
            id: { in: itemsToRemove.map(item => Number(item.id)) }
          }
        });
      }

      // Find items we need to fetch details for (new items not in current inventory)
      const newItemNames = Object.keys(validatedData.inventory).filter(
        name => !currentItemsMap.has(name)
      );

      // Fetch details for new items only
      const newItemDetails = newItemNames.length > 0
        ? await prisma.itemDetails.findMany({
          where: { inGameName: { in: newItemNames } },
          select: { id: true, inGameName: true }
        })
        : [];

      // Create combined item details map
      const allItemDetailsMap = new Map<string, { id: string; inGameName: string }>();

      // Add existing items
      currentItemsMap.forEach(({ itemDetails }, name) => {
        allItemDetailsMap.set(name, itemDetails);
      });

      // Add new items
      newItemDetails.forEach(item => {
        allItemDetailsMap.set(item.inGameName, item);
      });

      // Process upserts for all received items using batched transactions
      const affectedItemDetailsIds = new Set<string>();
      const upsertOperations = [];

      for (const [inGameName, quantity] of Object.entries(validatedData.inventory) as [string, number][]) {
        const itemDetails = allItemDetailsMap.get(inGameName);

        if (!itemDetails) {
          console.warn(`Item with inGameName ${inGameName} not found in database`);
          continue;
        }

        affectedItemDetailsIds.add(itemDetails.id);
        upsertOperations.push({
          botId: validatedData.id,
          itemDetailsId: itemDetails.id,
          quantity
        });
      }

      // Execute upserts in batches to avoid connection pool exhaustion
      const BATCH_SIZE = 20;
      for (let i = 0; i < upsertOperations.length; i += BATCH_SIZE) {
        const batch = upsertOperations.slice(i, i + BATCH_SIZE);

        await prisma.$transaction(async (tx) => {
          const batchPromises = batch.map(operation =>
            tx.botInventory.upsert({
              where: {
                botId_itemDetailsId: {
                  botId: operation.botId,
                  itemDetailsId: operation.itemDetailsId
                }
              },
              update: { quantity: operation.quantity },
              create: {
                botId: operation.botId,
                itemDetailsId: operation.itemDetailsId,
                quantity: operation.quantity
              }
            })
          );

          await Promise.all(batchPromises);
        });
      }

      // Use quantityCalculator to update quantities for all affected items
      const allAffectedItemIds = [
        ...removedItemDetailsIds,
        ...Array.from(affectedItemDetailsIds)
      ];

      if (allAffectedItemIds.length > 0) {
        console.log(`Updating quantities for ${allAffectedItemIds.length} affected items`);
        
        // Use the centralized quantity calculator to update all affected items
        await quantityCalculator.updateMultipleItemQuantities(allAffectedItemIds);
        
        console.log('Quantity update completed for all affected items');
      }

    } catch (error) {
      console.error('Failed to sync bot inventory:', error);
      throw error;
    }
  },

  /**
   * Get bot inventory from database
   * @param botId Bot ID
   * @returns Bot inventory as dictionary format
   */
  getBotInventory: async (botId: string) => {
    try {
      const botInventory = await prisma.botInventory.findMany({
        where: { botId },
        include: {
          itemDetails: {
            select: {
              inGameName: true
            }
          }
        }
      });

      const inventoryDict: Record<string, number> = {};
      
      for (const item of botInventory) {
        inventoryDict[item.itemDetails.inGameName] = item.quantity;
      }

      return inventoryDict;
    } catch (error) {
      console.error('Error getting bot inventory:', error);
      return null;
    }
  },

  /**
   * Get user inventory from database
   * @param userId User ID
   * @returns User inventory as dictionary format
   */
  getUserInventory: async (userId: string) => {
    try {
      const user = await userService.getUser(userId);
      const userInventory = await prisma.userInventory.findMany({
        where: { userId: user.id },
        include: {
          itemDetails: {
            select: {
              inGameName: true
            }
          }
        }
      });

      // Convert to dictionary format: { itemName: { quantity: number } }
      const inventoryDict: Record<string, number> = {};
      
      for (const item of userInventory) {
        inventoryDict[item.itemDetails.inGameName] = item.quantity;
      }

      return inventoryDict;
    } catch (error) {
      console.error('Error getting user inventory:', error);
      return null;
    }
  },

  /**
   * Sync available quantity - ensures database availableQuantity matches real available quantity
   * Calculates real available quantity by summing bot inventories and subtracting items in active trades
   * @deprecated Use quantityCalculator.updateAllItemQuantities() instead for comprehensive quantity management
   * @returns Object with success status and correction details
   */
  syncAvailableQuantity: async () => {
    console.warn('[DEPRECATED] syncAvailableQuantity is deprecated. Use quantityCalculator.updateAllItemQuantities() instead.');
    
    try {
      console.log('Starting available quantity sync...');
      
      // Get all items with their current database values
      const allItems = await prisma.itemDetails.findMany({
        select: {
          id: true,
          inGameName: true,
          availableQuantity: true
        }
      });

      // Calculate real total quantities from bot inventories
      const botInventoryTotals = await prisma.botInventory.groupBy({
        by: ['itemDetailsId'],
        _sum: {
          quantity: true
        }
      });

      // Calculate quantities currently in active trades (IN_PROGRESS status)
      const inProgressTradeQuantities = await prisma.tradeItem.groupBy({
        by: ['itemDetailsId'],
        where: {
          Trade: {
            status: 'IN_PROGRESS'
          }
        },
        _sum: {
          quantity: true
        }
      });

      // Create maps for efficient lookups
      const botTotalMap = new Map(
        botInventoryTotals.map(item => [item.itemDetailsId, item._sum?.quantity || 0])
      );

      const tradingQuantityMap = new Map(
        inProgressTradeQuantities.map(item => [item.itemDetailsId, item._sum?.quantity || 0])
      );

      const corrections: Array<{
        itemId: string;
        itemName: string;
        oldQuantity: number;
        newQuantity: number;
        difference: number;
      }> = [];

      // Calculate real available quantities and find discrepancies
      const updatePromises = allItems.map(async (item) => {
        const totalInBots = botTotalMap.get(item.id) || 0;
        const totalInTrades = tradingQuantityMap.get(item.id) || 0;
        const realAvailableQuantity = Math.max(0, totalInBots - totalInTrades);

        // Check if there's a discrepancy
        if (item.availableQuantity !== realAvailableQuantity) {
          const difference = realAvailableQuantity - item.availableQuantity;
          
          corrections.push({
            itemId: item.id,
            itemName: item.inGameName,
            oldQuantity: item.availableQuantity,
            newQuantity: realAvailableQuantity,
            difference
          });

          // Update the database
          return prisma.itemDetails.update({
            where: { id: item.id },
            data: { availableQuantity: realAvailableQuantity }
          });
        }
        
        return null;
      });

      // Execute all updates
      await Promise.all(updatePromises);

      // Log corrections for monitoring
      if (corrections.length > 0) {
        console.log(`Available quantity sync completed. ${corrections.length} corrections made:`);
        corrections.forEach(correction => {
          console.log(`  ${correction.itemName}: ${correction.oldQuantity} → ${correction.newQuantity} (${correction.difference > 0 ? '+' : ''}${correction.difference})`);
        });
      } else {
        console.log('Available quantity sync completed. No corrections needed.');
      }

      return {
        success: true,
        correctionsCount: corrections.length,
        corrections,
        message: `Sync completed. ${corrections.length} corrections made.`
      };

    } catch (error) {
      console.error('Failed to sync available quantities:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
        correctionsCount: 0,
        corrections: []
      };
    }
  }
};
