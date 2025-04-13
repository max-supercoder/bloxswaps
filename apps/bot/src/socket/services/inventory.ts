import { prisma } from '@bloxswaps/database';
import { ItemDetailsSchema } from '../../schemas/index.js';
import { BotInventoryData } from '../../types/structure.types.js';
import { userService } from './user.js';

export const inventoryService = {
  /**
   * Update total quantities for specified items or all items if no IDs provided
   * @param itemIds Optional array of item IDs to update
   * @return Object with success status and message
   */
  updateTotalQuantities: async (itemIds?: string[]) => {
    try {
      if (itemIds && itemIds.length > 0) {
        const batchSize = 10;
        for (let i = 0; i < itemIds.length; i += batchSize) {
          const batch = itemIds.slice(i, i + batchSize);

          // Get both total and available quantities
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

          // Update each item with both quantities
          for (const item of itemQuantities) {
            await prisma.itemDetails.update({
              where: { id: item.itemDetailsId },
              data: {
                totalQuantity: item._sum?.quantity || 0,
                availableQuantity: item._sum?.quantity || 0
              }
            });
          }

          // Handle items with no inventory entries
          const processedIds = itemQuantities.map(item => item.itemDetailsId);
          const missingIds = batch.filter(id => !processedIds.includes(id));

          if (missingIds.length > 0) {
            await prisma.itemDetails.updateMany({
              where: { id: { in: missingIds } },
              data: {
                totalQuantity: 0,
                availableQuantity: 0
              }
            });
          }
        }
      } else {
        // Update all items
        const itemIds = await prisma.botInventory.groupBy({
          by: ['itemDetailsId'],
        });

        for (const { itemDetailsId } of itemIds) {
          const totals = await prisma.botInventory.aggregate({
            where: { itemDetailsId },
            _sum: {
              quantity: true
            }
          });

          await prisma.itemDetails.update({
            where: { id: itemDetailsId },
            data: {
              totalQuantity: totals._sum?.quantity || 0,
              availableQuantity: totals._sum?.quantity || 0
            }
          });
        }

        // Reset quantities for items without inventory
        const allItemDetailsIds = itemIds.map(item => item.itemDetailsId);
        await prisma.itemDetails.updateMany({
          where: {
            id: { notIn: allItemDetailsIds as string[] }
          },
          data: {
            totalQuantity: 0,
            availableQuantity: 0
          }
        });
      }

      return { success: true, message: "Total and available quantities updated successfully" };
    } catch (error) {
      console.error('Failed to update quantities:', error);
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

      // Process all items with proper upsert operation
      const upsertPromises = validatedItems
        .filter(item => !!item.inGameName)
        .map(async (validItem) => {
          try {
            // Use upsert to handle both create and update cases
            const item = await prisma.itemDetails.upsert({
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

            updatedItemIds.push(item.id);
            return item;
          } catch (error) {
            console.error(`Failed to upsert item ${validItem.inGameName}:`, error);
            throw error;
          }
        });

      await Promise.all(upsertPromises);
      return updatedItemIds;
    } catch (error) {
      console.error('Failed to update item details:', error);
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
      const user = await userService.getUser(userId);
      // Create a new inventory request
      await prisma.inventoryRequest.create({
        data: {
          userId: user.id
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
      const user = await userService.getUser(userId);

      // Find the most recent pending inventory request
      const { recentRequest } = await inventoryService.recentInventoryRequest(userId);

      // Update the inventory request to mark it as completed
      if (recentRequest) {
        await prisma.inventoryRequest.update({
          where: {
            id: recentRequest.id
          },
          data: {
            completedAt: new Date()
          }
        });
      }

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

      // Delete all existing user inventory items for this user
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
          console.log(`Skipping non-existent item please update item details: ${inGameName}`);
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
      return { success: true, message: "Inventory updated successfully" };
    } catch (error) {
      console.error('Failed to update user inventory', { error });
      return { success: false, message: "Failed to update inventory" };
    }
  },

  /**
   * Update available quantities for items in a trade
   * @param tradeId The ID of the trade
   * @param action The action being performed: 'cancel' (return to available)
   * @returns Object with success status and message
   */
  updateItemAvailability: async (tradeId: string) => {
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
        // When cancelling a trade, increase available quantity (return items)
        const quantityChange = tradeItem.quantity;

        // Update the available quantity
        await prisma.itemDetails.update({
          where: { id: tradeItem.itemDetailsId },
          data: {
            availableQuantity: {
              increment: quantityChange
            }
          }
        });
      }

      return {
        success: true
      };
    } catch (error) {
      console.error(`Error updating item availability:`, error);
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
      // Check for the most recent request using the Prisma client
      const user = await userService.getUser(userId);
      const recentRequest = await prisma.inventoryRequest.findFirst({
        where: { userId: user.id, completedAt: null },
        orderBy: { createdAt: 'desc' }
      });

      // Only return true if we found a request AND it's not completed
      const hasPendingRequest = recentRequest !== null && recentRequest.completedAt === null;

      return {
        recentRequest: recentRequest,
        hasPendingRequest
      };
    } catch (error) {
      console.error('Failed to check inventory request status', { error, userId });
      return { recentRequest: null, hasPendingRequest: false };
    }
  },

  /**
   * Sync bot inventory - gets current items, compares with received items, deletes missing items, and updates/creates remaining items
   * @param botId The bot ID
   * @param formattedInventory Array of formatted inventory items with botId, inGameName, quantity
   * @returns Object with counts of updated and deleted items
   */
  syncBotInventory: async (botId: string, formattedInventory: BotInventoryData[]) => {
    try {
      // Get all current items for this bot
      const currentBotItems = await prisma.botInventory.findMany({
        where: { botId },
        include: {
          itemDetails: {
            select: {
              id: true,
              inGameName: true
            }
          }
        }
      });

      // Map to a simpler structure for comparison
      const mappedItems = currentBotItems.map(item => ({
        inGameName: item.itemDetails.inGameName,
        id: item.id,
        itemDetailsId: item.itemDetailsId,
        quantity: item.quantity
      }));

      // Create a set of inGameNames from the received inventory for efficient lookup
      const receivedItemNames = new Set(formattedInventory.map(item => item.inGameName));

      // Find items that exist in DB but are not in the received inventory
      const missingItems = mappedItems.filter(item => !receivedItemNames.has(item.inGameName));

      let deletedCount = 0;
      if (missingItems.length > 0) {
        // Get list of itemDetailsIds to check and update
        const itemDetailsIds = missingItems.map(item => item.itemDetailsId);

        // Delete the items from this bot's inventory first
        const botInventoryIdsToDelete = missingItems.map(item => Number(item.id));
        if (botInventoryIdsToDelete.length > 0) {
          // Log items being deleted
          for (const item of missingItems) {
            console.log(`Deleting item ${item.inGameName} from bot ${botId}`);
          }

          const result = await prisma.botInventory.deleteMany({
            where: {
              botId,
              id: {
                in: botInventoryIdsToDelete
              }
            }
          });
          deletedCount = result.count;
          console.log(`Deleted ${deletedCount} items from bot ${botId}`);
        }

        // For each removed item, check if it exists in any other bot's inventory
        // This is more efficient than updating all items and then recounting
        if (itemDetailsIds.length > 0) {
          // Check which items still exist in other bots' inventories
          const itemsStillInInventory = await prisma.botInventory.groupBy({
            by: ['itemDetailsId'],
            where: {
              itemDetailsId: { in: itemDetailsIds },
              botId: { not: botId } // Check other bots, not this one
            },
            _sum: {
              quantity: true
            }
          });

          // Get bot information for logging
          const botsWithItems = await prisma.botInventory.findMany({
            where: {
              itemDetailsId: { in: itemDetailsIds },
              botId: { not: botId }
            },
            include: {
              itemDetails: {
                select: { inGameName: true }
              }
            }
          });

          // Create maps for quick lookups
          const remainingQuantities = new Map(
            itemsStillInInventory.map(item => [
              item.itemDetailsId,
              item._sum?.quantity || 0
            ])
          );

          // Update each item's quantities based on whether it exists elsewhere
          for (const itemDetailsId of itemDetailsIds) {
            const remainingQty = remainingQuantities.get(itemDetailsId) || 0;

            // Find item name for logging
            const itemName = missingItems.find(item => item.itemDetailsId === itemDetailsId)?.inGameName || 'unknown';

            // Find which bots still have this item
            const botsWithThisItem = botsWithItems
              .filter(item => item.itemDetailsId === itemDetailsId)
              .map(item => item.botId);

            if (botsWithThisItem.length > 0) {
              console.log(`Item ${itemName} still exists in bots: ${botsWithThisItem.join(', ')}`);
            } else {
              console.log(`Item ${itemName} no longer exists in any bot's inventory`);
            }

            // If the item exists in other bots' inventories, update with remaining quantity
            // Otherwise, set quantities to zero
            await prisma.itemDetails.update({
              where: { id: itemDetailsId },
              data: {
                totalQuantity: remainingQty,
                availableQuantity: remainingQty
              }
            });

            console.log(`Updated item ${itemName} quantity to: ${remainingQty}`);
          }

          console.log(`Updated quantities for ${itemDetailsIds.length} removed items`);
        }
      }

      // Process all received items - update or create as needed
      let updatedCount = 0;
      const updatedItemIds = new Set<string>();

      for (const item of formattedInventory) {
        // Find the item details by inGameName
        const itemDetails = await prisma.itemDetails.findUnique({
          where: { inGameName: item.inGameName },
          select: { id: true }
        });

        // If item doesn't exist in ItemDetails, log and skip
        if (!itemDetails) {
          console.warn(`Item with inGameName ${item.inGameName} not found in database`);
          continue;
        }

        // Add the item's details ID to the updated IDs set
        updatedItemIds.add(itemDetails.id);

        // Use a single upsert operation to update or create
        const result = await prisma.botInventory.upsert({
          where: {
            botId_itemDetailsId: {
              botId: botId,
              itemDetailsId: itemDetails.id
            }
          },
          update: {
            quantity: item.quantity
          },
          create: {
            botId: botId,
            itemDetailsId: itemDetails.id,
            quantity: item.quantity
          }
        });

        if (result) updatedCount++;
      }

      // Update total quantities for all affected items at once
      if (updatedItemIds.size > 0) {
        console.log(`Updating total quantities for ${updatedItemIds.size} different items`);
        await inventoryService.updateTotalQuantities(Array.from(updatedItemIds));
      }

      console.log(`Inventory sync complete: ${updatedCount} items updated, ${deletedCount} items deleted`);
      return {
        updated: updatedCount,
        deleted: deletedCount
      };
    } catch (error) {
      console.error('Failed to sync bot inventory:', error);
      throw error;
    }
  },
};
