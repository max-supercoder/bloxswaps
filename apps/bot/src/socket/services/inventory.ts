import { prisma } from '@bloxswaps/database';
import {
  ItemDetailsSchema
} from '../../schemas/index.js';
import { BotInventoryData } from '../../types/structure.types.js';


export const inventoryService = {
  /**
   * Update total quantities for specified items or all items if no IDs provided
   * @param itemIds Optional array of item IDs to update
   * @return Object with success status and message
   */
  updateTotalQuantities: async (itemIds?: string[]) => {
    try {
      // Use a more efficient approach to avoid deadlocks
      if (itemIds && itemIds.length > 0) {
        // Process items in batches to reduce lock contention
        const batchSize = 10;
        for (let i = 0; i < itemIds.length; i += batchSize) {
          const batch = itemIds.slice(i, i + batchSize);

          // Get the sum of quantities for each item in this batch
          const itemQuantities = await prisma.botInventory.groupBy({
            by: ['itemDetailsId'],
            where: {
              itemDetailsId: {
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
              where: { id: item.itemDetailsId },
              data: { totalQuantity: item._sum?.quantity || 0 }
            });
          }

          // Handle items that might not have any inventory entries
          const processedIds = itemQuantities.map(item => item.itemDetailsId);
          const missingIds = batch.filter(id => !processedIds.includes(id));

          if (missingIds.length > 0) {
            await prisma.itemDetails.updateMany({
              where: { id: { in: missingIds } },
              data: { totalQuantity: 0 }
            });
          }
        }
      } else {
        // If no specific items are provided, update all items
        // Get all unique item IDs from inventory
        const itemIds = await prisma.botInventory.groupBy({
          by: ['itemDetailsId'],
        });

        // Update each item's total quantity
        for (const { itemDetailsId } of itemIds) {
          const total = await prisma.botInventory.aggregate({
            where: { itemDetailsId },
            _sum: { quantity: true }
          });

          await prisma.itemDetails.update({
            where: { id: itemDetailsId },
            data: { totalQuantity: total._sum?.quantity || 0 }
          });
        }

        // Set totalQuantity to 0 for any items that don't have inventory entries
        const allItemDetailsIds = itemIds.map(item => item.itemDetailsId);

        await prisma.itemDetails.updateMany({
          where: {
            id: { notIn: allItemDetailsIds as string[] }
          },
          data: { totalQuantity: 0 }
        });
      }

      return { success: true, message: "Total quantities updated successfully" };
    } catch (error) {
      console.error('Failed to update total quantities:', error);
      throw error;
    }
  },

  /**
   * Bulk create or update item details without touching bot inventory
   * @param items Dictionary of item details to create or update
   * @returns Array of updated item details IDs
   */
  bulkUpsertItemDetails: async (items: Record<string, object>) => {
    try {
      // Convert dictionary to array with inGameName
      const itemsArray = Object.entries(items).map(([inGameName, details]) => ({
        inGameName,
        ...(details as object)
      }));

      const validatedItems = itemsArray.map(item => ItemDetailsSchema.parse(item));
      const updatedItemIds: string[] = [];

      // Process all items - create new items only
      const createPromises = validatedItems
        .filter(item => !!item.inGameName)
        .map(async (validItem) => {
          try {
            // Create new item
            const newItem = await prisma.itemDetails.create({
              data: {
                inGameName: validItem.inGameName,
                displayName: validItem.displayName,
                type: validItem.type,
                year: validItem.year,
                image: '',
                assetId: validItem.assetId,
                rarity: validItem.rarity,
                chroma: validItem.chroma
              }
            });

            updatedItemIds.push(newItem.id);
            return newItem;
          } catch (error) {
            console.error(`Failed to create item ${validItem.inGameName}:`, error);
            throw error;
          }
        });

      await Promise.all(createPromises);
      return updatedItemIds;
    } catch (error) {
      console.error('Failed to update item details:', error);
      throw error;
    }
  },
  /**
   * Sync bot inventory quantities by inGameName instead of itemDetailsId
   * @param data Bot inventory data with botId, inGameName, and quantity
   * @param updateTotals Whether to update total quantities after syncing (defaults to true)
   * @returns Updated inventory item
   */
  updateBotInventory: async (data: BotInventoryData, updateTotals = true) => {
    try {
      const updatedItemIds = new Set<string>();

      // First, find the item details by inGameName
      const itemDetails = await prisma.itemDetails.findUnique({
        where: { inGameName: data.inGameName },
        select: { id: true }
      });

      // If item doesn't exist, log and skip
      if (!itemDetails) {
        console.warn(`Item with inGameName ${data.inGameName} not found in database`);
        return null;
      }

      // Add the current item's details ID to the updated IDs set
      updatedItemIds.add(itemDetails.id);

      const result = await prisma.$transaction(async (tx) => {
        // Use a single upsert operation with the named unique constraint
        return await tx.botInventory.upsert({
          where: {
            botId_itemDetailsId: {
              botId: data.botId,
              itemDetailsId: itemDetails.id
            }
          },
          update: {
            quantity: data.quantity
          },
          create: {
            botId: data.botId,
            itemDetailsId: itemDetails.id,
            quantity: data.quantity
          }
        });
      });

      // Update total quantities for the updated item
      if (updateTotals && updatedItemIds.size > 0) {
        await inventoryService.updateTotalQuantities(Array.from(updatedItemIds));
      }

      return result;
    } catch (error) {
      console.error('Failed to update bot inventory by inGameName:', error);
      throw error;
    }
  },

  /**
   * Get all bots with their inventory details
   * @returns Array of bots with detailed inventory
   */
  // getBotsWithInventory: async () => {
  //   try {
  //     const bots = await prisma.bot.findMany({
  //       include: {
  //         inventories: {
  //           include: {
  //             itemDetails: true
  //           }
  //         }
  //       }
  //     });

  //     // Format the response to match the expected structure
  //     return bots.map(bot => ({
  //       id: bot.id,
  //       name: bot.name,
  //       inventory: bot.inventories.map(inv => ({
  //         inGameName: inv.itemDetails.inGameName,
  //         type: inv.itemDetails.type,
  //         quantity: inv.quantity
  //       }))
  //     }));
  //   } catch (error) {
  //     console.error('Failed to get bots with inventory:', error);
  //     throw error;
  //   }
  // },


  /**
   * Create inventory request
   * @param userId User ID
   * @returns Boolean indicating success
   */

  createInventoryRequest: async (userId: string) => {
    try {
      // First find the user
      const user = await prisma.user.findUnique({
        where: { robloxUserId: userId }
      });

      if (!user) {
        console.error(`User with robloxUserId ${userId} not found`);
        return false;
      }

      // Create a new inventory request
      await prisma.inventoryRequest.create({
        data: {
          requestId: user.id
        }
      });

      console.log(`Created inventory request for user ${userId}`);
      return true;
    } catch (error) {
      console.error('Failed to create user inventory request', { error });
      throw error;
    }
  },


  /**
   * Set user inventory
   * @param userId User ID
   * @param inventory Dictionary of inventory items
   */
  updateUserInventory: async (userId: string, inventory: object) => {
    try {
      // First find the user
      const user = await prisma.user.findUnique({
        where: { robloxUserId: userId }
      });

      if (!user) {
        console.warn(`User with robloxUserId ${userId} not found`);
        return { success: false, message: "User not found" };
      }

      // Create a new inventory request to mark this update
      await prisma.inventoryRequest.create({
        data: {
          requestId: user.id
        }
      });

      // Track item names in the new inventory for later comparison
      const newInventoryItemNames = new Set(Object.keys(inventory || {}));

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

      // Get all existing user inventory entries for this user
      const existingUserInventories = await prisma.userInventory.findMany({
        where: {
          userId: user.id
        },
        include: {
          item: true
        }
      });

      // Create a lookup map for existing user inventory entries
      const existingUserInventoryMap = new Map(
        existingUserInventories.map(inv => [inv.item.inGameName, inv])
      );

      // Delete all existing user inventory items
      await prisma.userInventory.deleteMany({
        where: {
          userId: user.id
        }
      });

      // Create new inventory entries for each item
      const userInventoryCreate = [];
      for (const [inGameName, details] of Object.entries(inventory || {})) {
        // Skip if item doesn't exist
        if (!existingItemsMap.has(inGameName)) {
          console.log(`Skipping non-existent item in user inventory: ${inGameName}`);
          continue;
        }

        const itemDetails = existingItemsMap.get(inGameName)!;

        // Create new user inventory entry
        userInventoryCreate.push({
          itemDetailsId: itemDetails.id,
          userId: user.id,
          quantity: (details as any).quantity
        });
      }

      // Batch create all new inventory items
      if (userInventoryCreate.length > 0) {
        await prisma.userInventory.createMany({
          data: userInventoryCreate
        });
      }

      console.log(`Updated inventory for user ${userId} with ${userInventoryCreate.length} items`);
      return { success: true, message: "Inventory updated successfully" };
    } catch (error) {
      console.error('Failed to update user inventory', { error });
      return { success: false, message: "Failed to update inventory" };
    }
  },

  getUserInventory: async (userId: string) => {
    try {
      const userInventory = await prisma.userInventory.findMany({
        where: { userId: userId },
        include: {
          item: true,
        }
      });

      return userInventory;
    } catch (error) {
      console.error('Failed to get user inventory', { error });
      throw error;
    }
  },

  /**
   * Update available quantities for items in a trade
   * @param tradeId The ID of the trade
   * @param action The action being performed: 'reserve' (new trade), 'complete' (keep reserved), or 'cancel' (return to available)
   * @returns Object with success status and message
   */
  updateItemAvailability: async (tradeId: number, action: 'reserve' | 'cancel') => {
    try {
      // Get the trade with its items
      const trade = await prisma.trade.findUnique({
        where: { id: tradeId },
        include: {
          items: {
            include: {
              itemDetails: true
            }
          }
        }
      });

      if (!trade) {
        console.error(`Trade ${tradeId} not found`);
        return { success: false, message: "Trade not found" };
      }

      // For each item in the trade
      for (const tradeItem of trade.items) {
        // Determine how to adjust the quantity based on the action
        let quantityChange = 0;

        switch (action) {
          case 'reserve':
            // When creating a trade, decrease available quantity
            quantityChange = -tradeItem.quantity;
            break;
          case 'cancel':
            // When cancelling a trade, increase available quantity (return items)
            quantityChange = tradeItem.quantity;
            break;
        }

        // Only update if there's a change to make
        if (quantityChange !== 0) {
          await prisma.itemDetails.update({
            where: { id: tradeItem.itemDetailsId },
            data: {
              availableQuantity: {
                increment: quantityChange
              }
            }
          });
        }
      }

      return {
        success: true,
        message: action === 'reserve'
          ? "Items reserved successfully"
          : action === 'cancel'
            ? "Items returned to available inventory"
            : "Trade completed successfully"
      };
    } catch (error) {
      console.error(`Error ${action} item availability:`, error);
      throw error;
    }
  },

  /**
   * Check if user has a recent inventory request
   * @param userId User ID
   * @returns Boolean indicating if user has a recent request
   */
  recentInventoryRequest: async (userId: string) => {
    try {
      // First find the user
      const user = await prisma.user.findUnique({
        where: { robloxUserId: userId }
      });

      if (!user) {
        return false;
      }

      // Check for the most recent request using the Prisma client
      const recentRequest = await prisma.inventoryRequest.findFirst({
        where: { requestId: user.id },
        orderBy: { createdAt: 'desc' }
      });

      return recentRequest !== null;
    } catch (error) {
      console.error('Failed to check inventory request status', { error, userId });
      return false;
    }
  },
};
